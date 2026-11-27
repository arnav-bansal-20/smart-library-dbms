from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import date, datetime, timezone
from app.core.database import get_db, get_mongo_db
from app.core.security import (
    verify_password,
    get_password_hash,
    create_access_token,
    decode_access_token,
    check_login_rate_limit,
    record_failed_login,
    clear_failed_logins,
)
from app.core.dependencies import get_current_user, oauth2_scheme
from app.core.audit import log_audit_event
from app.models.sql_models import Member
from app.models.schemas import MemberRegister, MemberLogin, MemberResponse, Token

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _authenticate_member(email: str, password: str, db: Session, mongo_db) -> Member:
    """Shared authentication helper with brute-force rate limiting and audit logging."""
    wait_seconds = check_login_rate_limit(email.lower())
    if wait_seconds is not None:
        log_audit_event(
            mongo_db,
            action="LOGIN_RATE_LIMITED",
            actor_id=None,
            actor_email=email,
            actor_role="anonymous",
            target_type="MEMBER",
            details=f"Blocked for {wait_seconds}s due to repeated failed attempts",
        )
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many failed login attempts. Try again in {wait_seconds} seconds.",
        )

    member = db.query(Member).filter(Member.email == email).first()
    if not member or not verify_password(password, member.password_hash):
        attempts = record_failed_login(email.lower())
        log_audit_event(
            mongo_db,
            action="LOGIN_FAILED",
            actor_id=member.member_id if member else None,
            actor_email=email,
            actor_role=member.role if member else "unknown",
            target_type="MEMBER",
            details=f"Failed login attempt #{attempts}",
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    clear_failed_logins(email.lower())
    return member


@router.post("/register", response_model=MemberResponse, status_code=status.HTTP_201_CREATED)
def register_member(member_in: MemberRegister, db: Session = Depends(get_db)):
    """Registers a new library member with bcrypt password hashing."""
    existing = db.query(Member).filter(Member.email == member_in.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email address already exists.",
        )

    # Security: Public registration ALWAYS assigns 'member' role.
    # Librarian/admin accounts can only be created by an Admin via /api/admin/create-staff.
    role = "member"

    new_member = Member(
        name=member_in.name,
        email=member_in.email,
        phone_number=member_in.phone_number,
        password_hash=get_password_hash(member_in.password),
        role=role,
        join_date=date.today(),
    )
    db.add(new_member)
    db.commit()
    db.refresh(new_member)
    return new_member


@router.post("/login", response_model=Token)
def login_for_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
    mongo_db=Depends(get_mongo_db),
):
    """Authenticates member via OAuth2 form (username=email, password) and issues JWT."""
    member = _authenticate_member(form_data.username, form_data.password, db, mongo_db)
    access_token = create_access_token(
        data={"sub": member.email, "role": member.role, "member_id": member.member_id}
    )
    return {"access_token": access_token, "token_type": "bearer", "user": member}


@router.post("/login-json", response_model=Token)
def login_json(
    credentials: MemberLogin,
    db: Session = Depends(get_db),
    mongo_db=Depends(get_mongo_db),
):
    """JSON-based login endpoint for frontend convenience."""
    member = _authenticate_member(credentials.email, credentials.password, db, mongo_db)
    access_token = create_access_token(
        data={"sub": member.email, "role": member.role, "member_id": member.member_id}
    )
    return {"access_token": access_token, "token_type": "bearer", "user": member}


@router.post("/logout", response_model=dict)
def logout_and_revoke_token(
    token: str = Depends(oauth2_scheme),
    current_user: Member = Depends(get_current_user),
    mongo_db=Depends(get_mongo_db),
):
    """Revokes the active JWT token by storing its jti in MongoDB `revoked_tokens`."""
    payload = decode_access_token(token) or {}
    jti = payload.get("jti")
    if jti:
        try:
            mongo_db.revoked_tokens.update_one(
                {"jti": jti},
                {"$set": {"jti": jti, "member_id": current_user.member_id, "revoked_at": datetime.now(timezone.utc)}},
                upsert=True,
            )
        except Exception:
            pass
    return {"success": True, "message": "Logged out and token revoked."}


@router.get("/me", response_model=MemberResponse)
def get_current_member_profile(current_user: Member = Depends(get_current_user)):
    """Returns profile information for the authenticated user."""
    return current_user
