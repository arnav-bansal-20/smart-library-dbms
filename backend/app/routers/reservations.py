from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from bson import ObjectId
from app.core.database import get_db, get_mongo_db
from app.core.dependencies import get_current_user, require_role
from app.models.sql_models import Member, Reservation
from app.models.schemas import (
    ReservationCreate,
    ReservationResponse,
    BookReservationStatusResponse,
)
from app.services import reservation_service

router = APIRouter(prefix="/reservations", tags=["Reservations & Waitlist"])


@router.post("", response_model=ReservationResponse, status_code=status.HTTP_201_CREATED)
def reserve_book(
    req: ReservationCreate,
    db: Session = Depends(get_db),
    mongo_db=Depends(get_mongo_db),
    current_user: Member = Depends(get_current_user),
):
    """Places the authenticated member into the FCFS waitlist for an unavailable book."""
    return reservation_service.create_reservation(db, mongo_db, current_user.member_id, req.book_id)


@router.get("/my", response_model=List[ReservationResponse])
def get_my_reservations(
    db: Session = Depends(get_db),
    mongo_db=Depends(get_mongo_db),
    current_user: Member = Depends(get_current_user),
):
    """Returns only the authenticated member's reservations with live queue positions."""
    reservation_service.expire_stale_reservations(db, mongo_db)
    rows = (
        db.query(Reservation)
        .filter(Reservation.member_id == current_user.member_id)
        .order_by(Reservation.reserved_at.desc(), Reservation.reservation_id.desc())
        .all()
    )
    return [reservation_service.format_reservation(db, r) for r in rows]


@router.get("/book/{book_id}/status", response_model=BookReservationStatusResponse)
def get_book_reservation_status(
    book_id: int,
    db: Session = Depends(get_db),
    mongo_db=Depends(get_mongo_db),
    current_user: Member = Depends(get_current_user),
):
    """
    Returns total waitlist size and ONLY the caller's own reservation status/position
    for the given book (never exposes other members' private reservation data).
    """
    reservation_service.expire_stale_reservations(db, mongo_db, book_id=book_id)
    total_waiting = (
        db.query(Reservation)
        .filter(Reservation.book_id == book_id, Reservation.status == "waiting")
        .count()
    )
    my_res = (
        db.query(Reservation)
        .filter(
            Reservation.book_id == book_id,
            Reservation.member_id == current_user.member_id,
            Reservation.status.in_(["waiting", "ready"]),
        )
        .first()
    )
    return {
        "book_id": book_id,
        "total_waiting": total_waiting,
        "my_reservation": reservation_service.format_reservation(db, my_res) if my_res else None,
    }


@router.get("/notifications")
def get_my_reservation_notifications(
    mongo_db=Depends(get_mongo_db),
    current_user: Member = Depends(get_current_user),
):
    """Fetches reservation availability & expiry notifications from MongoDB `notification_logs`."""
    try:
        docs = list(
            mongo_db.notification_logs.find({"member_id": current_user.member_id})
            .sort("created_at", -1)
            .limit(20)
        )
        return [
            {
                "id": str(d["_id"]),
                "book_id": d.get("book_id"),
                "reservation_id": d.get("reservation_id"),
                "type": d.get("type"),
                "message": d.get("message"),
                "is_read": d.get("is_read", False),
                "created_at": d.get("created_at"),
            }
            for d in docs
        ]
    except Exception:
        return []


@router.post("/notifications/{notif_id}/read", response_model=dict)
def mark_notification_read(
    notif_id: str,
    mongo_db=Depends(get_mongo_db),
    current_user: Member = Depends(get_current_user),
):
    """Marks a member's own notification as read."""
    try:
        oid = ObjectId(notif_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid notification ID.")

    res = mongo_db.notification_logs.update_one(
        {"_id": oid, "member_id": current_user.member_id},
        {"$set": {"is_read": True}},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found.")
    return {"success": True}


@router.post("/{reservation_id}/cancel", response_model=ReservationResponse)
def cancel_reservation_endpoint(
    reservation_id: int,
    db: Session = Depends(get_db),
    mongo_db=Depends(get_mongo_db),
    current_user: Member = Depends(get_current_user),
):
    """Cancels a reservation (member owns it, or Librarian/Admin)."""
    return reservation_service.cancel_reservation(db, mongo_db, reservation_id, current_user)


@router.get("/all", response_model=List[ReservationResponse])
def get_all_reservations(
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    mongo_db=Depends(get_mongo_db),
    current_user: Member = Depends(require_role(["admin", "librarian"])),
):
    """Lists all reservations in deterministic FIFO order (Librarian/Admin only)."""
    reservation_service.expire_stale_reservations(db, mongo_db)
    query = db.query(Reservation)
    if status_filter:
        query = query.filter(Reservation.status == status_filter)
    rows = query.order_by(Reservation.reserved_at.asc(), Reservation.reservation_id.asc()).limit(200).all()
    return [reservation_service.format_reservation(db, r, include_member_name=True) for r in rows]


@router.post("/{reservation_id}/fulfill", response_model=dict)
def fulfill_reservation_endpoint(
    reservation_id: int,
    db: Session = Depends(get_db),
    mongo_db=Depends(get_mongo_db),
    current_user: Member = Depends(require_role(["admin", "librarian"])),
):
    """Fulfills a 'ready' reservation by issuing the book to the member (Librarian/Admin only)."""
    return reservation_service.fulfill_reservation(db, mongo_db, reservation_id, current_user)


@router.post("/expire-overdue", response_model=dict)
def expire_overdue_reservations_endpoint(
    db: Session = Depends(get_db),
    mongo_db=Depends(get_mongo_db),
    current_user: Member = Depends(require_role(["admin", "librarian"])),
):
    """Sweeps and expires any 'ready' holds past 48 hours and reallocates to the next waiting member."""
    count = reservation_service.expire_stale_reservations(db, mongo_db)
    return {"success": True, "expired_count": count}
