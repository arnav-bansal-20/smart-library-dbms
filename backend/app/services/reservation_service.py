from datetime import datetime, timezone
from typing import Optional, List
from fastapi import HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text, func
from sqlalchemy.exc import IntegrityError
from app.models.sql_models import Book, Loan, Member, Reservation
from app.core.audit import log_audit_event


def log_reservation_notification(
    mongo_db,
    member_id: int,
    book_id: int,
    reservation_id: int,
    notif_type: str,
    message: str,
) -> None:
    """Stores non-transactional reservation notifications in MongoDB `notification_logs`."""
    if mongo_db is None:
        return
    try:
        mongo_db.notification_logs.insert_one({
            "member_id": member_id,
            "book_id": book_id,
            "reservation_id": reservation_id,
            "type": notif_type,
            "message": message,
            "is_read": False,
            "created_at": datetime.now(timezone.utc),
        })
    except Exception:
        pass


def compute_queue_position(db: Session, reservation: Reservation) -> Optional[int]:
    """Computes deterministic 1-based FIFO queue position for a 'waiting' reservation."""
    if reservation.status != "waiting":
        return None
    ahead = (
        db.query(func.count(Reservation.reservation_id))
        .filter(
            Reservation.book_id == reservation.book_id,
            Reservation.status == "waiting",
            (
                (Reservation.reserved_at < reservation.reserved_at)
                | (
                    (Reservation.reserved_at == reservation.reserved_at)
                    & (Reservation.reservation_id <= reservation.reservation_id)
                )
            ),
        )
        .scalar()
    )
    return int(ahead or 1)


def format_reservation(
    db: Session,
    res: Reservation,
    include_member_name: bool = False,
) -> dict:
    """Formats a Reservation ORM row into a safe response dict."""
    hours_rem = None
    if res.status == "ready" and res.expires_at:
        diff = (res.expires_at - datetime.utcnow()).total_seconds() / 3600.0
        hours_rem = round(max(0.0, diff), 1)

    return {
        "reservation_id": res.reservation_id,
        "member_id": res.member_id,
        "book_id": res.book_id,
        "status": res.status,
        "reserved_at": res.reserved_at,
        "ready_at": res.ready_at,
        "expires_at": res.expires_at,
        "fulfilled_at": res.fulfilled_at,
        "cancelled_at": res.cancelled_at,
        "queue_position": compute_queue_position(db, res),
        "hours_remaining": hours_rem,
        "book_title": res.book.title if res.book else None,
        "member_name": res.member.name if (include_member_name and res.member) else None,
    }


def notify_newly_ready_reservations(db: Session, mongo_db, book_id: int, prev_ready_ids: set[int]) -> None:
    """Finds reservations for book_id that transitioned to 'ready' and logs notifications."""
    current_ready = (
        db.query(Reservation)
        .filter(Reservation.book_id == book_id, Reservation.status == "ready")
        .all()
    )
    for res in current_ready:
        if res.reservation_id not in prev_ready_ids:
            title = res.book.title if res.book else f"Book #{book_id}"
            log_reservation_notification(
                mongo_db,
                member_id=res.member_id,
                book_id=book_id,
                reservation_id=res.reservation_id,
                notif_type="reservation_ready",
                message=f"Good news! '{title}' is now available for you. Please collect it within 48 hours.",
            )


def expire_stale_reservations(db: Session, mongo_db, book_id: Optional[int] = None) -> int:
    """
    Atomically expires any 'ready' reservations past their 48-hour window and
    allocates freed copies to the next eligible waiting member(s).
    Returns the number of reservations expired.
    """
    if book_id is not None:
        book_ids = [book_id]
    else:
        rows = (
            db.query(Reservation.book_id)
            .filter(
                Reservation.status == "ready",
                Reservation.expires_at.isnot(None),
                Reservation.expires_at < text("NOW(6)"),
            )
            .distinct()
            .all()
        )
        book_ids = [r[0] for r in rows]

    expired_count = 0
    for bid in book_ids:
        # Snapshot existing 'ready' & expired IDs before sweep
        prev_ready_ids = {
            r[0]
            for r in db.query(Reservation.reservation_id)
            .filter(Reservation.book_id == bid, Reservation.status == "ready")
            .all()
        }
        stale_rows = (
            db.query(Reservation)
            .filter(
                Reservation.book_id == bid,
                Reservation.status == "ready",
                Reservation.expires_at.isnot(None),
                Reservation.expires_at < text("NOW(6)"),
            )
            .all()
        )
        expired_ids = [(r.reservation_id, r.member_id, r.book.title if r.book else f"Book #{bid}") for r in stale_rows]

        # Lock BOOK row FOR UPDATE and invoke stored procedure expire_book_reservations
        db.query(Book).filter(Book.book_id == bid).with_for_update().first()
        db.execute(text("CALL expire_book_reservations(:bid)"), {"bid": bid})
        db.commit()

        expired_count += len(expired_ids)
        for res_id, mem_id, title in expired_ids:
            log_reservation_notification(
                mongo_db,
                member_id=mem_id,
                book_id=bid,
                reservation_id=res_id,
                notif_type="reservation_expired",
                message=f"Your 48-hour hold for '{title}' has expired and was passed to the next waiting member.",
            )
        notify_newly_ready_reservations(db, mongo_db, bid, prev_ready_ids)

    return expired_count


def create_reservation(db: Session, mongo_db, member_id: int, book_id: int) -> dict:
    """
    Creates a FIFO waitlist reservation for a book when all copies are unavailable.
    Enforces: no duplicate active reservations, no reserving if copies are free,
    and no reserving a book the member already has on active loan.
    """
    # 1. Expire stale holds first so availability is accurate
    expire_stale_reservations(db, mongo_db, book_id=book_id)

    # 2. Lock BOOK row FOR UPDATE
    book = db.query(Book).filter(Book.book_id == book_id).with_for_update().first()
    if not book:
        db.rollback()
        raise HTTPException(status_code=404, detail="Book not found.")

    if book.available_copies > 0:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail="Copies are currently available on the shelf; you can borrow this book directly instead of reserving.",
        )

    # 3. Prevent reserving a book the member currently has borrowed
    active_loan = (
        db.query(Loan)
        .filter(
            Loan.member_id == member_id,
            Loan.book_id == book_id,
            Loan.status.in_(["issued", "overdue"]),
        )
        .first()
    )
    if active_loan:
        db.rollback()
        raise HTTPException(status_code=400, detail="You already have a copy of this book borrowed.")

    # 4. Prevent duplicate active reservations
    existing = (
        db.query(Reservation)
        .filter(
            Reservation.member_id == member_id,
            Reservation.book_id == book_id,
            Reservation.status.in_(["waiting", "ready"]),
        )
        .first()
    )
    if existing:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=f"You already have an active '{existing.status}' reservation for this book.",
        )

    new_res = Reservation(
        member_id=member_id,
        book_id=book_id,
        status="waiting",
    )
    try:
        db.add(new_res)
        db.commit()
        db.refresh(new_res)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Duplicate active reservation is not allowed.")

    return format_reservation(db, new_res)


def cancel_reservation(db: Session, mongo_db, reservation_id: int, actor: Member) -> dict:
    """
    Cancels an active reservation. If it was 'ready', releases the held copy
    and atomically allocates it to the next eligible waiting member.
    """
    res = db.query(Reservation).filter(Reservation.reservation_id == reservation_id).first()
    if not res:
        raise HTTPException(status_code=404, detail="Reservation not found.")

    if actor.role == "member" and res.member_id != actor.member_id:
        raise HTTPException(status_code=403, detail="You can only cancel your own reservations.")

    # Lock BOOK then Reservation FOR UPDATE
    book = db.query(Book).filter(Book.book_id == res.book_id).with_for_update().first()
    res = db.query(Reservation).filter(Reservation.reservation_id == reservation_id).with_for_update().first()

    if res.status in ("fulfilled", "cancelled", "expired"):
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Cannot cancel a reservation that is already '{res.status}'.")

    was_ready = res.status == "ready"
    prev_ready_ids = {
        r[0]
        for r in db.query(Reservation.reservation_id)
        .filter(Reservation.book_id == res.book_id, Reservation.status == "ready")
        .all()
    }

    res.status = "cancelled"
    res.cancelled_at = datetime.utcnow()

    if was_ready and book and book.available_copies < book.total_copies:
        book.available_copies += 1

    db.flush()

    if was_ready:
        # Allocate freed copy to next eligible waiting member (if any)
        db.execute(text("CALL expire_book_reservations(:bid)"), {"bid": res.book_id})

    db.commit()
    db.refresh(res)

    if was_ready:
        notify_newly_ready_reservations(db, mongo_db, res.book_id, prev_ready_ids)

    log_audit_event(
        mongo_db,
        action="CANCEL_RESERVATION",
        actor_id=actor.member_id,
        actor_email=actor.email,
        actor_role=actor.role,
        target_type="RESERVATION",
        target_id=res.reservation_id,
        details=f"Cancelled reservation #{res.reservation_id} for book #{res.book_id}",
    )
    return format_reservation(db, res, include_member_name=actor.role in ("admin", "librarian"))


def fulfill_reservation(db: Session, mongo_db, reservation_id: int, actor: Member) -> dict:
    """
    Librarian/Admin fulfills a 'ready' reservation by issuing the held copy
    to the reserving member via the ACID `issue_book` stored procedure.
    """
    res = db.query(Reservation).filter(Reservation.reservation_id == reservation_id).first()
    if not res:
        raise HTTPException(status_code=404, detail="Reservation not found.")

    # Expire stale holds first so expired reservations cannot be fulfilled
    expire_stale_reservations(db, mongo_db, book_id=res.book_id)
    db.refresh(res)

    if res.status == "expired":
        raise HTTPException(status_code=400, detail="Reservation has expired (48-hour collection window elapsed).")
    if res.status != "ready":
        raise HTTPException(status_code=400, detail=f"Only 'ready' reservations can be fulfilled (current status: '{res.status}').")

    db.execute(
        text("CALL issue_book(:member_id, :book_id, @status_code, @message)"),
        {"member_id": res.member_id, "book_id": res.book_id},
    )
    proc_res = db.execute(text("SELECT @status_code AS code, @message AS msg")).first()
    db.commit()

    if proc_res[0] != 0:
        raise HTTPException(status_code=400, detail=proc_res[1])

    book_title = res.book.title if res.book else f"Book #{res.book_id}"
    log_reservation_notification(
        mongo_db,
        member_id=res.member_id,
        book_id=res.book_id,
        reservation_id=res.reservation_id,
        notif_type="reservation_fulfilled",
        message=f"Your reserved copy of '{book_title}' has been issued to you.",
    )
    log_audit_event(
        mongo_db,
        action="FULFILL_RESERVATION",
        actor_id=actor.member_id,
        actor_email=actor.email,
        actor_role=actor.role,
        target_type="RESERVATION",
        target_id=res.reservation_id,
        details=f"Fulfilled reservation #{res.reservation_id}: {proc_res[1]}",
    )
    return {"success": True, "message": proc_res[1], "reservation_id": res.reservation_id}
