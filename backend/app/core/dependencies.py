from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db, get_mongo_db
from app.core.security import decode_access_token
from app.models.sql_models import Member

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")
oauth2_scheme_optional = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
    mongo_db=Depends(get_mongo_db),
) -> Member:
    """Dependency that authenticates the caller via JWT token and checks revocation."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_access_token(token)
    if payload is None:
        raise credentials_exception

    # Reject revoked tokens (logged out)
    jti = payload.get("jti")
    if jti:
        try:
            if mongo_db.revoked_tokens.find_one({"jti": jti}):
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Token has been revoked. Please log in again.",
                    headers={"WWW-Authenticate": "Bearer"},
                )
        except HTTPException:
            raise
        except Exception:
            pass

    email: str = payload.get("sub")
    if email is None:
        raise credentials_exception

    member = db.query(Member).filter(Member.email == email).first()
    if member is None:
        raise credentials_exception

    return member


def get_optional_current_user(
    token: str = Depends(oauth2_scheme_optional),
    db: Session = Depends(get_db),
):
    """Returns the authenticated Member if a valid Bearer token is present, else None."""
    if not token:
        return None
    payload = decode_access_token(token)
    if payload is None:
        return None
    email: str = payload.get("sub")
    if not email:
        return None
    return db.query(Member).filter(Member.email == email).first()


def require_role(allowed_roles: List[str]):
    """Dependency factory enforcing Role-Based Access Control (RBAC)."""
    def role_checker(current_user: Member = Depends(get_current_user)):
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied: Requires one of roles {allowed_roles}, your role is '{current_user.role}'."
            )
        return current_user
    return role_checker
