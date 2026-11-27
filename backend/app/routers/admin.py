from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import text, func, case, or_, and_
from datetime import date
from typing import List, Dict, Any
from app.core.database import get_db, get_mongo_db
from app.core.dependencies import require_role
from app.core.security import get_password_hash
from app.core.audit import log_audit_event
from app.models.sql_models import Book, Member, Loan, FinePayment, Category, Reservation
from app.models.schemas import AdminStatsResponse, MemberRegister, MemberResponse

router = APIRouter(prefix="/admin", tags=["Admin & Analytics"])

@router.get("/stats", response_model=AdminStatsResponse)
def get_admin_dashboard_stats(
    db: Session = Depends(get_db),
    mongo_db = Depends(get_mongo_db),
    current_user: Member = Depends(require_role(["admin", "librarian"]))
):
    """
    Aggregates library operational statistics across MySQL and MongoDB.
    Demonstrates reading from SQL Views and MongoDB Aggregation Pipelines.
    """
    # SQL Inventory & Circulation Stats
    total_books = db.query(Book).count()
    inv_stats = db.query(
        func.coalesce(func.sum(Book.total_copies), 0),
        func.coalesce(func.sum(Book.available_copies), 0)
    ).first()
    total_copies = int(inv_stats[0]) if inv_stats else 0
    available_copies = int(inv_stats[1]) if inv_stats else 0

    total_members = db.query(Member).count()
    active_loans = db.query(Loan).filter(Loan.status.in_(["issued", "overdue"])).count()
    overdue_loans = db.query(Loan).filter(
        or_(
            Loan.status == "overdue",
            and_(Loan.status == "issued", Loan.due_date < date.today(), Loan.return_date.is_(None))
        )
    ).count()

    # Fine metrics
    fine_stats = db.query(
        func.coalesce(func.sum(FinePayment.amount), 0.0),
        func.coalesce(func.sum(case((FinePayment.paid_status == "paid", FinePayment.amount), else_=0.0)), 0.0),
        func.coalesce(func.sum(case((FinePayment.paid_status == "pending", FinePayment.amount), else_=0.0)), 0.0)
    ).first()
    fines_accrued = float(fine_stats[0]) if fine_stats else 0.0
    fines_collected = float(fine_stats[1]) if fine_stats else 0.0
    fines_pending = float(fine_stats[2]) if fine_stats else 0.0

    # Read from MySQL View: popular_books_view
    popular_books = []
    try:
        pop_rows = db.execute(text("SELECT * FROM popular_books_view LIMIT 5")).mappings().all()
        popular_books = [dict(r) for r in pop_rows]
    except Exception:
        pass

    # Read from MongoDB search_logs: Trending Searches Aggregation Pipeline
    trending_searches = []
    try:
        pipeline = [
            {"$unwind": "$keywords"},
            {"$group": {"_id": "$keywords", "count": {"$sum": 1}}},
            {"$sort": {"count": -1}},
            {"$limit": 6}
        ]
        trending_searches = list(mongo_db.search_logs.aggregate(pipeline))
    except Exception:
        pass

    # Loans grouped by Category (SQL JOIN + GROUP BY)
    cat_rows = (
        db.query(
            Category.category_name,
            func.count(Loan.loan_id).label("loan_count")
        )
        .join(Book, Category.category_id == Book.category_id)
        .outerjoin(Loan, Book.book_id == Loan.book_id)
        .group_by(Category.category_id, Category.category_name)
        .order_by(func.count(Loan.loan_id).desc())
        .all()
    )
    loans_by_category = [
        {"category_name": row[0], "loan_count": int(row[1])}
        for row in cat_rows
    ]

    # Read from MongoDB reviews_text: Sentiment Breakdown Aggregation
    sentiment_breakdown = []
    total_reviews = 0
    total_searches = 0
    try:
        sent_pipeline = [
            {"$group": {"_id": "$sentiment_label", "count": {"$sum": 1}}}
        ]
        sentiment_breakdown = list(mongo_db.reviews_text.aggregate(sent_pipeline))
        total_reviews = mongo_db.reviews_text.count_documents({})
        total_searches = mongo_db.search_logs.count_documents({})
    except Exception:
        pass

    # Reservation statistics grouped by status
    res_rows = (
        db.query(Reservation.status, func.count(Reservation.reservation_id))
        .group_by(Reservation.status)
        .all()
    )
    reservation_stats = {
        "waiting": 0,
        "ready": 0,
        "fulfilled": 0,
        "cancelled": 0,
        "expired": 0,
    }
    for st, cnt in res_rows:
        if st in reservation_stats:
            reservation_stats[st] = int(cnt)

    return {
        "total_books": total_books,
        "total_inventory_copies": total_copies,
        "available_copies": available_copies,
        "total_members": total_members,
        "active_loans": active_loans,
        "overdue_loans": overdue_loans,
        "total_fines_accrued": fines_accrued,
        "total_fines_collected": fines_collected,
        "total_fines_pending": fines_pending,
        "popular_books": popular_books,
        "trending_searches": trending_searches,
        "loans_by_category": loans_by_category,
        "sentiment_breakdown": sentiment_breakdown,
        "total_searches": total_searches,
        "total_reviews": total_reviews,
        "reservation_stats": reservation_stats
    }

@router.get("/members-summary")
def get_member_loan_summary(
    db: Session = Depends(get_db),
    current_user: Member = Depends(require_role(["admin", "librarian"]))
):
    """
    Returns aggregated member activity directly from `member_loan_summary_view`.
    """
    try:
        rows = db.execute(text("SELECT * FROM member_loan_summary_view ORDER BY total_loans_count DESC")).mappings().all()
        return [dict(r) for r in rows]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to query member_loan_summary_view: {str(e)}")


@router.post("/create-staff", response_model=MemberResponse, status_code=status.HTTP_201_CREATED)
def create_staff_account(
    staff_in: MemberRegister,
    db: Session = Depends(get_db),
    mongo_db = Depends(get_mongo_db),
    current_user: Member = Depends(require_role(["admin"]))
):
    """
    Admin-only endpoint to create approved Librarian or Admin accounts.
    Prevents privilege escalation through the public /auth/register endpoint.
    """
    if db.query(Member).filter(Member.email == staff_in.email).first():
        raise HTTPException(status_code=400, detail="A user with this email address already exists.")

    allowed_role = staff_in.role if staff_in.role in ["librarian", "admin"] else "librarian"
    new_staff = Member(
        name=staff_in.name,
        email=staff_in.email,
        phone_number=staff_in.phone_number,
        password_hash=get_password_hash(staff_in.password),
        role=allowed_role,
        join_date=date.today()
    )
    db.add(new_staff)
    db.commit()
    db.refresh(new_staff)

    log_audit_event(
        mongo_db,
        action="CREATE_STAFF",
        actor_id=current_user.member_id,
        actor_email=current_user.email,
        actor_role=current_user.role,
        target_type="MEMBER",
        target_id=new_staff.member_id,
        details=f"Created {allowed_role} account for {new_staff.email}",
    )
    return new_staff


@router.get("/audit-logs")
def get_audit_logs(
    limit: int = 50,
    mongo_db = Depends(get_mongo_db),
    current_user: Member = Depends(require_role(["admin"]))
):
    """Returns recent security & administrative audit events from MongoDB `audit_logs`."""
    docs = list(mongo_db.audit_logs.find({}, {"_id": 0}).sort("timestamp", -1).limit(limit))
    return docs
