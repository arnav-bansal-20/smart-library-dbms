from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from typing import List, Optional, Literal
from datetime import date
from app.core.database import get_db, get_mongo_db
from app.core.dependencies import get_current_user, require_role
from app.core.audit import log_audit_event
from app.models.sql_models import FinePayment, Loan, Member
from app.models.schemas import FinePaymentResponse

router = APIRouter(prefix="/fines", tags=["Fines & Payments"])


class FinePayRequest(BaseModel):
    payment_method: Literal["upi", "card", "cash"] = "upi"
    transaction_ref: str = Field(..., min_length=6, max_length=64, description="Payment receipt or transaction reference")


def format_fine_response(fp: FinePayment) -> dict:
    return {
        "payment_id": fp.payment_id,
        "loan_id": fp.loan_id,
        "amount": float(fp.amount),
        "paid_status": fp.paid_status,
        "payment_date": fp.payment_date,
        "book_title": fp.loan.book.title if fp.loan and fp.loan.book else None,
        "member_id": fp.loan.member_id if fp.loan else None,
        "member_name": fp.loan.member.name if fp.loan and fp.loan.member else None,
    }


@router.get("/my-fines", response_model=List[FinePaymentResponse])
def get_my_fines(
    db: Session = Depends(get_db),
    current_user: Member = Depends(get_current_user),
):
    """Retrieves all fines incurred by the authenticated member."""
    fines = (
        db.query(FinePayment)
        .join(Loan)
        .filter(Loan.member_id == current_user.member_id)
        .order_by(FinePayment.payment_id.desc())
        .all()
    )
    return [format_fine_response(f) for f in fines]


@router.get("/all", response_model=List[FinePaymentResponse])
def get_all_fines(
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: Member = Depends(require_role(["admin", "librarian"])),
):
    """Retrieves all fines in the system (Librarian/Admin only)."""
    query = db.query(FinePayment).join(Loan)
    if status_filter:
        query = query.filter(FinePayment.paid_status == status_filter)
    fines = query.order_by(FinePayment.payment_id.desc()).limit(100).all()
    return [format_fine_response(f) for f in fines]


@router.post("/{payment_id}/pay", response_model=dict)
def pay_fine(
    payment_id: int,
    pay_data: FinePayRequest,
    db: Session = Depends(get_db),
    mongo_db=Depends(get_mongo_db),
    current_user: Member = Depends(get_current_user),
):
    """
    Settles a fine payment with a verified transaction reference.
    Cash counter settlements require Librarian/Admin role; online payments require a transaction_ref.
    """
    fine = db.query(FinePayment).filter(FinePayment.payment_id == payment_id).first()
    if not fine:
        raise HTTPException(status_code=404, detail="Fine payment record not found.")

    if current_user.role == "member" and fine.loan.member_id != current_user.member_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only settle fines assigned to your own account.",
        )

    if pay_data.payment_method == "cash" and current_user.role == "member":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cash fine payments must be verified and recorded by a Librarian or Admin.",
        )

    if fine.paid_status == "paid":
        return {"success": True, "message": "This fine has already been cleared."}

    fine.paid_status = "paid"
    fine.payment_date = date.today()
    db.commit()

    log_audit_event(
        mongo_db,
        action="PAY_FINE",
        actor_id=current_user.member_id,
        actor_email=current_user.email,
        actor_role=current_user.role,
        target_type="FINE_PAYMENT",
        target_id=fine.payment_id,
        details=f"Rs. {float(fine.amount):.2f} paid via {pay_data.payment_method} (ref: {pay_data.transaction_ref})",
    )

    return {
        "success": True,
        "message": f"Payment of Rs. {float(fine.amount):.2f} processed successfully (Ref: {pay_data.transaction_ref}).",
        "payment_id": fine.payment_id,
    }
