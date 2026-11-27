from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import text, func
from typing import List, Optional
from datetime import date, timedelta
from app.core.database import get_db, get_mongo_db
from app.core.dependencies import get_current_user, require_role
from app.core.audit import log_audit_event
from app.models.sql_models import Loan, Book, Member, FinePayment, Reservation
from app.models.schemas import LoanIssueRequest, LoanResponse
from app.services.reservation_service import notify_newly_ready_reservations

router = APIRouter(prefix="/loans", tags=["Loans & Circulation"])

def format_loan_response(loan: Loan) -> dict:
    fine_amt = float(loan.fine_payment.amount) if loan.fine_payment else None
    fine_stat = loan.fine_payment.paid_status if loan.fine_payment else None
    return {
        "loan_id": loan.loan_id,
        "member_id": loan.member_id,
        "book_id": loan.book_id,
        "issue_date": loan.issue_date,
        "due_date": loan.due_date,
        "return_date": loan.return_date,
        "status": loan.status,
        "book_title": loan.book.title if loan.book else None,
        "member_name": loan.member.name if loan.member else None,
        "fine_amount": fine_amt,
        "fine_status": fine_stat
    }

@router.post("/issue", response_model=dict)
def issue_book_endpoint(
    issue_data: LoanIssueRequest,
    db: Session = Depends(get_db),
    mongo_db = Depends(get_mongo_db),
    current_user: Member = Depends(require_role(["admin", "librarian"]))
):
    """
    Issues a book to a member (Librarian/Admin only — prevents unapproved self-issuing).
    Executes the MySQL Stored Procedure `issue_book` to enforce ACID validations:
    - Member loan limit (max 3 active loans)
    - Unpaid fines check
    - Available copies check
    """

    try:
        # Call Stored Procedure `issue_book`
        db.execute(
            text("CALL issue_book(:member_id, :book_id, @status_code, @message)"),
            {"member_id": issue_data.member_id, "book_id": issue_data.book_id}
        )
        res = db.execute(text("SELECT @status_code AS code, @message AS msg")).first()
        db.commit()

        status_code = res[0]
        message = res[1]

        if status_code != 0:
            raise HTTPException(status_code=400, detail=message)

        log_audit_event(
            mongo_db,
            action="ISSUE_BOOK",
            actor_id=current_user.member_id,
            actor_email=current_user.email,
            actor_role=current_user.role,
            target_type="LOAN",
            target_id=f"member:{issue_data.member_id},book:{issue_data.book_id}",
            details=message,
        )
        return {"success": True, "message": message}

    except HTTPException:
        raise
    except Exception as e:
        # Fallback pure-Python transaction if stored procedures are not initialized
        db.rollback()
        member = db.query(Member).filter(Member.member_id == issue_data.member_id).first()
        if not member:
            raise HTTPException(status_code=404, detail="Member not found")
        
        active_count = db.query(Loan).filter(
            Loan.member_id == issue_data.member_id,
            Loan.status.in_(["issued", "overdue"])
        ).count()
        if active_count >= 3:
            raise HTTPException(status_code=400, detail="Member reached maximum loan limit (3 active loans).")

        unpaid_fines = (
            db.query(FinePayment)
            .join(Loan)
            .filter(Loan.member_id == issue_data.member_id, FinePayment.paid_status == "pending")
            .count()
        )
        if unpaid_fines > 0:
            raise HTTPException(status_code=400, detail="Member has outstanding unpaid fines. Fines must be cleared first.")

        book = db.query(Book).filter(Book.book_id == issue_data.book_id).first()
        if not book or book.available_copies <= 0:
            raise HTTPException(status_code=400, detail="No copies currently available for this book.")

        new_loan = Loan(
            member_id=issue_data.member_id,
            book_id=issue_data.book_id,
            issue_date=date.today(),
            due_date=date.today() + timedelta(days=14),
            status="issued"
        )
        book.available_copies -= 1
        db.add(new_loan)
        db.commit()
        return {"success": True, "message": f"Book issued successfully due on {new_loan.due_date}"}

@router.post("/{loan_id}/return", response_model=dict)
def return_book_endpoint(
    loan_id: int,
    db: Session = Depends(get_db),
    mongo_db = Depends(get_mongo_db),
    current_user: Member = Depends(require_role(["admin", "librarian"]))
):
    """
    Returns an issued book (Librarian/Admin only).
    Executes the MySQL Stored Procedure `return_book` which triggers:
    - Incrementing available copies
    - Automatically computing late fine if returned after due_date (Rs. 2/day)
    """
    try:
        loan_row = db.query(Loan).filter(Loan.loan_id == loan_id).first()
        target_book_id = loan_row.book_id if loan_row else None
        prev_ready_ids = set()
        if target_book_id is not None:
            prev_ready_ids = {
                r[0]
                for r in db.query(Reservation.reservation_id)
                .filter(Reservation.book_id == target_book_id, Reservation.status == "ready")
                .all()
            }

        db.execute(
            text("CALL return_book(:loan_id, @status_code, @message)"),
            {"loan_id": loan_id}
        )
        res = db.execute(text("SELECT @status_code AS code, @message AS msg")).first()
        db.commit()

        status_code = res[0]
        message = res[1]

        if status_code != 0:
            raise HTTPException(status_code=400, detail=message)

        if target_book_id is not None:
            notify_newly_ready_reservations(db, mongo_db, target_book_id, prev_ready_ids)

        log_audit_event(
            mongo_db,
            action="RETURN_BOOK",
            actor_id=current_user.member_id,
            actor_email=current_user.email,
            actor_role=current_user.role,
            target_type="LOAN",
            target_id=loan_id,
            details=message,
        )
        return {"success": True, "message": message}

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        loan = db.query(Loan).filter(Loan.loan_id == loan_id).first()
        if not loan:
            raise HTTPException(status_code=404, detail="Loan not found")
        if loan.status == "returned":
            raise HTTPException(status_code=400, detail="This book has already been marked as returned.")

        today = date.today()
        loan.return_date = today
        loan.status = "returned"
        
        # Restore stock
        if loan.book.available_copies < loan.book.total_copies:
            loan.book.available_copies += 1

        # Check fine
        fine_msg = "Book returned on time. No fine."
        if today > loan.due_date:
            days_overdue = (today - loan.due_date).days
            fine_amount = days_overdue * 2.00
            fine_payment = FinePayment(
                loan_id=loan.loan_id,
                amount=fine_amount,
                paid_status="pending"
            )
            db.add(fine_payment)
            fine_msg = f"Book returned {days_overdue} days late. Fine of Rs. {fine_amount:.2f} generated."

        db.commit()
        return {"success": True, "message": fine_msg}

@router.get("/my-loans", response_model=List[LoanResponse])
def get_my_loans(
    db: Session = Depends(get_db),
    current_user: Member = Depends(get_current_user)
):
    """Fetches loan history and active borrows for the logged-in member."""
    loans = (
        db.query(Loan)
        .filter(Loan.member_id == current_user.member_id)
        .order_by(Loan.issue_date.desc())
        .all()
    )
    return [format_loan_response(l) for l in loans]

@router.get("/all", response_model=List[LoanResponse])
def get_all_loans(
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: Member = Depends(require_role(["admin", "librarian"]))
):
    """Fetches all library loans with optional status filter (Librarian/Admin only)."""
    query = db.query(Loan).order_by(Loan.issue_date.desc())
    if status_filter:
        query = query.filter(Loan.status == status_filter)
    loans = query.limit(100).all()
    return [format_loan_response(l) for l in loans]

@router.get("/overdue")
def get_overdue_loans_view(
    db: Session = Depends(get_db),
    current_user: Member = Depends(require_role(["admin", "librarian"]))
):
    """
    Fetches overdue loans directly from the MySQL database view `overdue_books_view`.
    Demonstrates reading from SQL Views.
    """
    try:
        result = db.execute(text("SELECT * FROM overdue_books_view")).mappings().all()
        return [dict(row) for row in result]
    except Exception:
        # Fallback if view query cannot be executed directly
        today = date.today()
        loans = (
            db.query(Loan)
            .filter(Loan.return_date.is_(None), Loan.due_date < today)
            .all()
        )
        return [
            {
                "loan_id": l.loan_id,
                "member_id": l.member_id,
                "member_name": l.member.name,
                "member_email": l.member.email,
                "member_phone": l.member.phone_number,
                "book_id": l.book_id,
                "book_title": l.book.title,
                "isbn": l.book.isbn,
                "category_name": l.book.category.category_name,
                "issue_date": str(l.issue_date),
                "due_date": str(l.due_date),
                "days_overdue": (today - l.due_date).days,
                "estimated_fine_rs": (today - l.due_date).days * 2.00,
                "loan_status": l.status
            }
            for l in loans
        ]
