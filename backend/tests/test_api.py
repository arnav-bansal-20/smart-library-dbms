"""
Automated Integration Test Suite for Smart Library Management System (FastAPI).
Tests run against the live MySQL and MongoDB databases using FastAPI's TestClient.

Run with:
    cd backend
    ./venv/bin/pytest -v tests/test_api.py
"""

import uuid
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.database import SessionLocal, mongo_db
from app.models.sql_models import Member, Loan, FinePayment, Review

client = TestClient(app)


# ---------------------------------------------------------------------------
# Helper: Log in and return Authorization headers for a given seeded account
# ---------------------------------------------------------------------------
def get_auth_headers(email: str, password: str = "password123") -> dict:
    resp = client.post(
        "/api/auth/login-json",
        json={"email": email, "password": password},
    )
    assert resp.status_code == 200, f"Login failed for {email}: {resp.text}"
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


# ---------------------------------------------------------------------------
# 1. AUTHENTICATION TESTS
# ---------------------------------------------------------------------------
def test_auth_login_and_me():
    """Verify seeded admin, librarian, and member accounts can log in and fetch /me."""
    for email, expected_role in [
        ("admin@library.edu", "admin"),
        ("sarah.librarian@library.edu", "librarian"),
        ("diya.patel@student.edu", "member"),
    ]:
        headers = get_auth_headers(email)
        me_resp = client.get("/api/auth/me", headers=headers)
        assert me_resp.status_code == 200
        assert me_resp.json()["role"] == expected_role


def test_auth_invalid_password_returns_401():
    """Verify incorrect password is rejected with 401 Unauthorized."""
    resp = client.post(
        "/api/auth/login-json",
        json={"email": "admin@library.edu", "password": "wrong_password"},
    )
    assert resp.status_code == 401


def test_auth_register_new_member():
    """Register a temporary member, verify login works, and confirm role escalation is blocked."""
    unique_email = f"pytest_{uuid.uuid4().hex[:8]}@student.edu"
    reg_resp = client.post(
        "/api/auth/register",
        json={
            "name": "Pytest Student",
            "email": unique_email,
            "phone_number": "+1-555-9999",
            "password": "password123",
            "role": "librarian",  # Attempt privilege escalation; must be forced to 'member'
        },
    )
    assert reg_resp.status_code == 201
    assert reg_resp.json()["role"] == "member"
    new_id = reg_resp.json()["member_id"]

    try:
        # Newly registered user should be able to log in
        headers = get_auth_headers(unique_email)
        assert "Authorization" in headers
    finally:
        # Clean up test user from MySQL
        db = SessionLocal()
        db.query(Member).filter(Member.member_id == new_id).delete()
        db.commit()
        db.close()


def test_admin_create_staff_rbac():
    """Verify only Admin can create librarian accounts via /api/admin/create-staff."""
    member_headers = get_auth_headers("diya.patel@student.edu")
    admin_headers = get_auth_headers("admin@library.edu")
    staff_email = f"pytest_lib_{uuid.uuid4().hex[:8]}@library.edu"

    payload = {
        "name": "Approved Librarian",
        "email": staff_email,
        "phone_number": "+1-555-8888",
        "password": "password123",
        "role": "librarian",
    }

    # Regular member must be rejected with 403
    denied = client.post("/api/admin/create-staff", json=payload, headers=member_headers)
    assert denied.status_code == 403

    # Admin succeeds with 201
    created = client.post("/api/admin/create-staff", json=payload, headers=admin_headers)
    assert created.status_code == 201
    assert created.json()["role"] == "librarian"
    staff_id = created.json()["member_id"]

    db = SessionLocal()
    db.query(Member).filter(Member.member_id == staff_id).delete()
    db.commit()
    db.close()


# ---------------------------------------------------------------------------
# 2. BOOKS & CATALOG TESTS
# ---------------------------------------------------------------------------
def test_books_list_filter_and_detail():
    """Verify book listing, category filtering, and single-book detail with MongoDB metadata."""
    all_books = client.get("/api/books")
    assert all_books.status_code == 200
    assert len(all_books.json()) >= 30

    filtered = client.get("/api/books?category_id=2")
    assert filtered.status_code == 200
    assert all(b["category_id"] == 2 for b in filtered.json())

    detail = client.get("/api/books/1")
    assert detail.status_code == 200
    data = detail.json()
    assert data["book_id"] == 1
    assert "description" in data
    assert len(data["authors"]) >= 1


def test_books_crud_and_rbac():
    """Verify librarian can Create/Update/Delete a book, while regular member gets 403."""
    member_headers = get_auth_headers("diya.patel@student.edu")
    librarian_headers = get_auth_headers("sarah.librarian@library.edu")

    payload = {
        "title": "Pytest Temporary Book",
        "isbn": f"978-{uuid.uuid4().int % 1000000000:09d}",
        "publisher": "Pytest Press",
        "category_id": 1,
        "total_copies": 2,
        "author_ids": [1],
    }

    # Regular member must be blocked
    forbidden = client.post("/api/books", json=payload, headers=member_headers)
    assert forbidden.status_code == 403

    # Librarian creates book
    created = client.post("/api/books", json=payload, headers=librarian_headers)
    assert created.status_code == 201
    book_id = created.json()["book_id"]

    try:
        # Librarian updates book
        updated = client.put(
            f"/api/books/{book_id}",
            json={"title": "Pytest Temporary Book Updated", "total_copies": 4},
            headers=librarian_headers,
        )
        assert updated.status_code == 200
        assert updated.json()["available_copies"] == 4
    finally:
        # Librarian deletes book
        deleted = client.delete(f"/api/books/{book_id}", headers=librarian_headers)
        assert deleted.status_code == 204


# ---------------------------------------------------------------------------
# 3. LOANS TESTS (Including 3-Loan Limit & Unpaid-Fine Block)
# ---------------------------------------------------------------------------
def test_loans_three_loan_limit_and_return():
    """
    Verify stored procedure `issue_book` enforces the max 3 active loans rule,
    and `return_book` restores available copies.
    Member 5 (Diya Patel) starts with 1 active loan and 0 unpaid fines.
    """
    lib_headers = get_auth_headers("sarah.librarian@library.edu")
    mem5_headers = get_auth_headers("diya.patel@student.edu")

    issued_loan_ids = []
    try:
        # Issue 2nd and 3rd active loans (Member 5 already has 1 active loan)
        for book_id in (7, 8):
            r = client.post(
                "/api/loans/issue",
                json={"member_id": 5, "book_id": book_id},
                headers=lib_headers,
            )
            assert r.status_code == 200, f"Expected success issuing book {book_id}: {r.text}"

        # Find newly created loan IDs so we can return/clean them up
        my_loans = client.get("/api/loans/my-loans", headers=mem5_headers).json()
        issued_loan_ids = [
            l["loan_id"] for l in my_loans if l["book_id"] in (7, 8) and l["status"] == "issued"
        ]
        assert len(issued_loan_ids) == 2

        # Attempt a 4th active loan -> must be blocked by stored procedure
        blocked = client.post(
            "/api/loans/issue",
            json={"member_id": 5, "book_id": 9},
            headers=lib_headers,
        )
        assert blocked.status_code == 400
        assert "maximum loan limit" in blocked.json()["detail"].lower()
    finally:
        # Return any loans created during this test so stock & state stay clean
        for lid in issued_loan_ids:
            ret = client.post(f"/api/loans/{lid}/return", headers=lib_headers)
            assert ret.status_code == 200


def test_loans_unpaid_fine_block_and_overdue_view():
    """
    Verify stored procedure `issue_book` blocks a member with unpaid fines.
    Member 8 (Kabir Mehta) has an unpaid pending fine (payment_id=2, Rs. 14.00).
    """
    lib_headers = get_auth_headers("sarah.librarian@library.edu")

    blocked = client.post(
        "/api/loans/issue",
        json={"member_id": 8, "book_id": 3},
        headers=lib_headers,
    )
    assert blocked.status_code == 400
    assert "unpaid fines" in blocked.json()["detail"].lower()

    overdue = client.get("/api/loans/overdue", headers=lib_headers)
    assert overdue.status_code == 200
    assert len(overdue.json()) >= 3


# ---------------------------------------------------------------------------
# 4. FINES TESTS
# ---------------------------------------------------------------------------
def test_fines_view_and_pay():
    """Verify Member 8 can view pending fines, cash self-pay is blocked, and UPI with ref succeeds."""
    mem8_headers = get_auth_headers("kabir.mehta@student.edu")

    fines_resp = client.get("/api/fines/my-fines", headers=mem8_headers)
    assert fines_resp.status_code == 200
    pending = [f for f in fines_resp.json() if f["paid_status"] == "pending"]
    assert len(pending) >= 1

    payment_id = pending[0]["payment_id"]
    try:
        # Cash self-payment by member must be rejected (requires librarian)
        cash_denied = client.post(
            f"/api/fines/{payment_id}/pay",
            json={"payment_method": "cash", "transaction_ref": "CASH-123456"},
            headers=mem8_headers,
        )
        assert cash_denied.status_code == 403

        # Online payment with valid transaction_ref succeeds
        pay_resp = client.post(
            f"/api/fines/{payment_id}/pay",
            json={"payment_method": "upi", "transaction_ref": "UPI-TEST-987654"},
            headers=mem8_headers,
        )
        assert pay_resp.status_code == 200
        assert "processed successfully" in pay_resp.json()["message"].lower()

        # Verify status is now 'paid'
        updated_fines = client.get("/api/fines/my-fines", headers=mem8_headers).json()
        paid_record = next(f for f in updated_fines if f["payment_id"] == payment_id)
        assert paid_record["paid_status"] == "paid"
    finally:
        # Restore pending status so seed state remains intact for demo
        db = SessionLocal()
        fp = db.query(FinePayment).filter(FinePayment.payment_id == payment_id).first()
        if fp:
            fp.paid_status = "pending"
            fp.payment_date = None
            db.commit()
        db.close()


def test_member_cannot_self_issue_book():
    """Verify members cannot issue books themselves without librarian/admin approval."""
    mem5_headers = get_auth_headers("diya.patel@student.edu")
    resp = client.post(
        "/api/loans/issue",
        json={"member_id": 5, "book_id": 7},
        headers=mem5_headers,
    )
    assert resp.status_code == 403


def test_jwt_logout_revocation():
    """Verify logging out revokes the JWT token so it can no longer be used."""
    headers = get_auth_headers("diya.patel@student.edu")
    assert client.get("/api/auth/me", headers=headers).status_code == 200

    logout_resp = client.post("/api/auth/logout", headers=headers)
    assert logout_resp.status_code == 200

    # Revoked token must now be rejected with 401
    after_logout = client.get("/api/auth/me", headers=headers)
    assert after_logout.status_code == 401


def test_login_rate_limit_blocks_after_5_failures():
    """Verify repeated failed login attempts trigger 429 rate-limit lockout."""
    target_email = f"ratelimit_{uuid.uuid4().hex[:8]}@student.edu"
    for _ in range(5):
        r = client.post("/api/auth/login-json", json={"email": target_email, "password": "wrong"})
        assert r.status_code == 401

    locked = client.post("/api/auth/login-json", json={"email": target_email, "password": "wrong"})
    assert locked.status_code == 429


# ---------------------------------------------------------------------------
# 5. REVIEWS & VADER SENTIMENT TESTS (Hybrid MySQL + MongoDB)
# ---------------------------------------------------------------------------
def test_reviews_add_and_list():
    """Verify submitting a review dual-writes to MySQL REVIEW and MongoDB reviews_text."""
    mem5_headers = get_auth_headers("diya.patel@student.edu")
    book_id = 7

    try:
        add_resp = client.post(
            "/api/reviews",
            json={
                "book_id": book_id,
                "rating": 5,
                "review_text": "An outstanding, clear, and practical machine learning guide!",
            },
            headers=mem5_headers,
        )
        assert add_resp.status_code == 201
        body = add_resp.json()
        assert body["sentiment_label"] == "positive"
        assert body["sentiment_score"] > 0

        list_resp = client.get(f"/api/reviews/book/{book_id}")
        assert list_resp.status_code == 200
        assert any(r["member_id"] == 5 for r in list_resp.json())
    finally:
        # Clean up test review from both MySQL and MongoDB
        db = SessionLocal()
        db.query(Review).filter(Review.member_id == 5, Review.book_id == book_id).delete()
        db.commit()
        db.close()
        mongo_db.reviews_text.delete_one({"member_id": 5, "book_id": book_id})


# ---------------------------------------------------------------------------
# 6. NLP SEARCH & RECOMMENDATIONS TESTS
# ---------------------------------------------------------------------------
def test_nlp_search_and_logging():
    """Verify natural language TF-IDF search returns ranked results and logs query."""
    before_count = mongo_db.search_logs.count_documents({})

    resp = client.get("/api/search?q=beginner+books+on+machine+learning")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_results"] > 0
    assert data["total_results"] <= 10
    assert data["results"][0]["similarity_score"] > 0

    after_count = mongo_db.search_logs.count_documents({})
    assert after_count == before_count + 1


def test_recommendations_for_member():
    """Verify content-based recommendations return unborrowed titles for a member."""
    resp = client.get("/api/recommend/5")
    assert resp.status_code == 200
    recs = resp.json()["recommendations"]
    assert len(recs) > 0
    assert "similarity_score" in recs[0]
