"""
Comprehensive Test Suite for Smart Book Reservation & Waitlist System.
Tests reservation creation, deterministic FIFO ordering (with timestamp tie-breaker),
automatic allocation on return, eligibility skipping, hold fulfillment, cancellation,
48-hour expiration, concurrent requests, privacy/RBAC, and inventory correctness.
"""

import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from fastapi.testclient import TestClient
from sqlalchemy import text
from app.main import app
from app.core.database import SessionLocal, mongo_db
from app.models.sql_models import Book, Loan, Reservation

client = TestClient(app)


def get_auth_headers(email: str, password: str = "password123") -> dict:
    resp = client.post("/api/auth/login-json", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def create_single_copy_test_book(lib_headers: dict) -> int:
    """Helper: creates a temporary 1-copy book for isolated reservation testing."""
    resp = client.post(
        "/api/books",
        json={
            "title": f"Reserve Test Book {uuid.uuid4().hex[:6]}",
            "isbn": f"978-{uuid.uuid4().int % 1000000000:09d}",
            "publisher": "Test Press",
            "category_id": 1,
            "total_copies": 1,
            "author_ids": [1],
        },
        headers=lib_headers,
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["book_id"]


def cleanup_test_book(book_id: int) -> None:
    """Cleans up temporary book, its loans, reservations, and notifications."""
    db = SessionLocal()
    db.query(Reservation).filter(Reservation.book_id == book_id).delete()
    db.query(Loan).filter(Loan.book_id == book_id).delete()
    db.query(Book).filter(Book.book_id == book_id).delete()
    db.commit()
    db.close()
    mongo_db.book_metadata.delete_one({"_id": book_id})
    mongo_db.notification_logs.delete_many({"book_id": book_id})


def test_reservation_creation_rules_and_duplicate_block():
    """
    1. Cannot reserve when available_copies > 0.
    2. Cannot reserve a book the member already has borrowed.
    3. Cannot create duplicate active reservations for the same member & book.
    """
    lib_headers = get_auth_headers("sarah.librarian@library.edu")
    mem5_headers = get_auth_headers("diya.patel@student.edu")   # member_id=5
    mem6_headers = get_auth_headers("rohan.verma@student.edu")  # member_id=6

    book_id = create_single_copy_test_book(lib_headers)
    try:
        # Copies are available (1/1) -> reservation must be rejected
        avail_err = client.post("/api/reservations", json={"book_id": book_id}, headers=mem6_headers)
        assert avail_err.status_code == 400
        assert "available" in avail_err.json()["detail"].lower()

        # Issue the 1 copy to Member 5 -> available_copies becomes 0
        issue = client.post("/api/loans/issue", json={"member_id": 5, "book_id": book_id}, headers=lib_headers)
        assert issue.status_code == 200

        # Member 5 already has the book borrowed -> cannot reserve
        self_borrow_err = client.post("/api/reservations", json={"book_id": book_id}, headers=mem5_headers)
        assert self_borrow_err.status_code == 400

        # Member 6 reserves -> succeeds with queue_position 1
        res1 = client.post("/api/reservations", json={"book_id": book_id}, headers=mem6_headers)
        assert res1.status_code == 201
        assert res1.json()["status"] == "waiting"
        assert res1.json()["queue_position"] == 1

        # Member 6 tries to reserve again -> duplicate active reservation rejected
        dup = client.post("/api/reservations", json={"book_id": book_id}, headers=mem6_headers)
        assert dup.status_code == 400
    finally:
        cleanup_test_book(book_id)


def test_fifo_ordering_tie_breaker_and_return_allocation_with_eligibility():
    """
    Verifies:
    - Deterministic FIFO ordering even when reserved_at timestamps are identical (tie-breaker on reservation_id).
    - When a copy is returned, ineligible waiting members (e.g. unpaid fines: Member 8) are skipped,
      and the copy is allocated to the first eligible waiting member (Member 6 -> 'ready', 48h window).
    - MongoDB notification is logged for the allocated member.
    - Another member (Member 7) cannot bypass the 'ready' hold via issue_book.
    """
    lib_headers = get_auth_headers("sarah.librarian@library.edu")
    mem6_headers = get_auth_headers("rohan.verma@student.edu")   # member_id=6 (eligible)
    mem12_headers = get_auth_headers("pooja.reddy@student.edu")  # member_id=12 (eligible)

    book_id = create_single_copy_test_book(lib_headers)
    try:
        # Issue to Member 5
        assert client.post("/api/loans/issue", json={"member_id": 5, "book_id": book_id}, headers=lib_headers).status_code == 200

        # Insert Member 8 (unpaid fine -> ineligible) and Member 6 & 12 with IDENTICAL timestamps
        same_ts = datetime(2026, 11, 26, 12, 0, 0)
        db = SessionLocal()
        r_inelig = Reservation(member_id=8, book_id=book_id, status="waiting", reserved_at=same_ts - timedelta(seconds=10))
        r_first = Reservation(member_id=6, book_id=book_id, status="waiting", reserved_at=same_ts)
        r_second = Reservation(member_id=12, book_id=book_id, status="waiting", reserved_at=same_ts)
        db.add_all([r_inelig, r_first, r_second])
        db.commit()
        r_first_id = r_first.reservation_id
        r_second_id = r_second.reservation_id
        loan_id = db.query(Loan.loan_id).filter(Loan.book_id == book_id, Loan.member_id == 5).scalar()
        db.close()

        # Verify tie-breaker queue positions: Member 6 is #2 (behind 8), Member 12 is #3
        status6 = client.get(f"/api/reservations/book/{book_id}/status", headers=mem6_headers).json()
        status12 = client.get(f"/api/reservations/book/{book_id}/status", headers=mem12_headers).json()
        assert status6["my_reservation"]["queue_position"] == 2
        assert status12["my_reservation"]["queue_position"] == 3

        # Return the book -> Member 8 is skipped (unpaid fine); Member 6 becomes 'ready'
        ret = client.post(f"/api/loans/{loan_id}/return", headers=lib_headers)
        assert ret.status_code == 200

        db = SessionLocal()
        book = db.query(Book).filter(Book.book_id == book_id).first()
        r6 = db.query(Reservation).filter(Reservation.reservation_id == r_first_id).first()
        r12 = db.query(Reservation).filter(Reservation.reservation_id == r_second_id).first()
        assert book.available_copies == 0  # Held copy is NOT freely borrowable
        assert r6.status == "ready"
        assert r6.expires_at is not None
        assert r12.status == "waiting"
        db.close()

        # Member 6 received a MongoDB notification
        notifs = client.get("/api/reservations/notifications", headers=mem6_headers).json()
        assert any(n["book_id"] == book_id and n["type"] == "reservation_ready" for n in notifs)

        # Member 7 cannot bypass Member 6's 'ready' hold
        bypass = client.post("/api/loans/issue", json={"member_id": 7, "book_id": book_id}, headers=lib_headers)
        assert bypass.status_code == 400

        # Librarian fulfills Member 6's 'ready' reservation -> becomes 'fulfilled' & creates LOAN
        fulfill = client.post(f"/api/reservations/{r_first_id}/fulfill", headers=lib_headers)
        assert fulfill.status_code == 200

        db = SessionLocal()
        r6_after = db.query(Reservation).filter(Reservation.reservation_id == r_first_id).first()
        book_after = db.query(Book).filter(Book.book_id == book_id).first()
        loan6 = db.query(Loan).filter(Loan.book_id == book_id, Loan.member_id == 6, Loan.status == "issued").first()
        assert r6_after.status == "fulfilled"
        assert loan6 is not None
        assert book_after.available_copies == 0
        db.close()
    finally:
        cleanup_test_book(book_id)


def test_cancel_and_48h_expiry_cascade_and_inventory_restoration():
    """
    Verifies:
    - Cancelling a 'ready' hold cascades allocation to the next waiting member.
    - Expiring a 'ready' hold past 48h releases the copy back to shelf when queue is empty.
    - Inventory available_copies stays exact (1/1) at the end.
    """
    lib_headers = get_auth_headers("sarah.librarian@library.edu")
    mem6_headers = get_auth_headers("rohan.verma@student.edu")
    mem12_headers = get_auth_headers("pooja.reddy@student.edu")

    book_id = create_single_copy_test_book(lib_headers)
    try:
        client.post("/api/loans/issue", json={"member_id": 5, "book_id": book_id}, headers=lib_headers)
        r6 = client.post("/api/reservations", json={"book_id": book_id}, headers=mem6_headers).json()
        r12 = client.post("/api/reservations", json={"book_id": book_id}, headers=mem12_headers).json()

        db = SessionLocal()
        loan_id = db.query(Loan.loan_id).filter(Loan.book_id == book_id, Loan.member_id == 5).scalar()
        db.close()

        # Return -> r6 becomes 'ready'
        assert client.post(f"/api/loans/{loan_id}/return", headers=lib_headers).status_code == 200

        # Member 6 cancels -> r12 automatically becomes 'ready'
        cancel6 = client.post(f"/api/reservations/{r6['reservation_id']}/cancel", headers=mem6_headers)
        assert cancel6.status_code == 200
        assert cancel6.json()["status"] == "cancelled"

        db = SessionLocal()
        r12_db = db.query(Reservation).filter(Reservation.reservation_id == r12["reservation_id"]).first()
        assert r12_db.status == "ready"
        # Simulate 49 hours passing by backdating expires_at
        r12_db.expires_at = datetime.utcnow() - timedelta(hours=1)
        db.commit()
        db.close()

        # Sweep expired holds -> r12 expires, queue is empty -> available_copies returns to 1!
        exp = client.post("/api/reservations/expire-overdue", headers=lib_headers)
        assert exp.status_code == 200
        assert exp.json()["expired_count"] >= 1

        db = SessionLocal()
        r12_final = db.query(Reservation).filter(Reservation.reservation_id == r12["reservation_id"]).first()
        book_final = db.query(Book).filter(Book.book_id == book_id).first()
        assert r12_final.status == "expired"
        assert book_final.available_copies == 1
        db.close()
    finally:
        cleanup_test_book(book_id)


def test_privacy_and_rbac_on_reservations():
    """Members cannot view /all, fulfill, or cancel another member's reservation."""
    lib_headers = get_auth_headers("sarah.librarian@library.edu")
    mem6_headers = get_auth_headers("rohan.verma@student.edu")
    mem12_headers = get_auth_headers("pooja.reddy@student.edu")

    book_id = create_single_copy_test_book(lib_headers)
    try:
        client.post("/api/loans/issue", json={"member_id": 5, "book_id": book_id}, headers=lib_headers)
        r6 = client.post("/api/reservations", json={"book_id": book_id}, headers=mem6_headers).json()

        # Member 12 cannot cancel Member 6's reservation
        assert client.post(f"/api/reservations/{r6['reservation_id']}/cancel", headers=mem12_headers).status_code == 403
        # Member 12 cannot list all reservations or fulfill
        assert client.get("/api/reservations/all", headers=mem12_headers).status_code == 403
        assert client.post(f"/api/reservations/{r6['reservation_id']}/fulfill", headers=mem12_headers).status_code == 403
        # Member 12's status endpoint does NOT expose Member 6's reservation
        st12 = client.get(f"/api/reservations/book/{book_id}/status", headers=mem12_headers).json()
        assert st12["total_waiting"] == 1
        assert st12["my_reservation"] is None
    finally:
        cleanup_test_book(book_id)


def test_concurrent_issue_and_reservation_safety():
    """Concurrent issue requests for the last copy must allow only 1 winner and keep available_copies >= 0."""
    lib_headers = get_auth_headers("sarah.librarian@library.edu")
    book_id = create_single_copy_test_book(lib_headers)
    try:
        def try_issue(member_id: int) -> int:
            return client.post("/api/loans/issue", json={"member_id": member_id, "book_id": book_id}, headers=lib_headers).status_code

        with ThreadPoolExecutor(max_workers=4) as pool:
            statuses = list(pool.map(try_issue, [5, 6, 11, 12]))

        assert statuses.count(200) == 1
        assert statuses.count(400) == 3

        db = SessionLocal()
        book = db.query(Book).filter(Book.book_id == book_id).first()
        assert book.available_copies == 0
        db.close()
    finally:
        cleanup_test_book(book_id)
