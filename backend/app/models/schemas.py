from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import date, datetime

# --- Auth & User Schemas ---
class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "MemberResponse"

class TokenPayload(BaseModel):
    sub: Optional[str] = None
    role: Optional[str] = None

class MemberRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    phone_number: str = Field(..., min_length=5, max_length=25)
    password: str = Field(..., min_length=6)
    role: Optional[str] = "member"

class MemberLogin(BaseModel):
    email: EmailStr
    password: str

class MemberResponse(BaseModel):
    member_id: int
    name: str
    email: EmailStr
    phone_number: str
    role: str
    join_date: date

    class Config:
        from_attributes = True

# --- Category & Author Schemas ---
class CategoryBase(BaseModel):
    category_name: str
    description: Optional[str] = None

class CategoryResponse(CategoryBase):
    category_id: int

    class Config:
        from_attributes = True

class AuthorBase(BaseModel):
    author_name: str
    nationality: Optional[str] = None

class AuthorResponse(AuthorBase):
    author_id: int

    class Config:
        from_attributes = True

# --- Book Schemas ---
class BookBase(BaseModel):
    title: str
    isbn: str
    publisher: str
    category_id: int
    total_copies: int = Field(default=1, ge=1)

class BookCreate(BookBase):
    author_ids: List[int] = []

class BookUpdate(BaseModel):
    title: Optional[str] = None
    publisher: Optional[str] = None
    category_id: Optional[int] = None
    total_copies: Optional[int] = None
    available_copies: Optional[int] = None
    author_ids: Optional[List[int]] = None

class BookResponse(BookBase):
    book_id: int
    available_copies: int
    category: Optional[CategoryResponse] = None
    authors: List[AuthorResponse] = []
    average_rating: Optional[float] = None
    total_reviews: Optional[int] = 0
    avg_sentiment: Optional[float] = None

    class Config:
        from_attributes = True

# --- Loan Schemas ---
class LoanIssueRequest(BaseModel):
    member_id: int
    book_id: int

class LoanResponse(BaseModel):
    loan_id: int
    member_id: int
    book_id: int
    issue_date: date
    due_date: date
    return_date: Optional[date] = None
    status: str
    book_title: Optional[str] = None
    member_name: Optional[str] = None
    fine_amount: Optional[float] = None
    fine_status: Optional[str] = None

    class Config:
        from_attributes = True

# --- Fine Payment Schemas ---
class FinePaymentResponse(BaseModel):
    payment_id: int
    loan_id: int
    amount: float
    paid_status: str
    payment_date: Optional[date] = None
    book_title: Optional[str] = None
    member_id: Optional[int] = None
    member_name: Optional[str] = None

    class Config:
        from_attributes = True

# --- Review Schemas (Hybrid SQL + NoSQL) ---
class ReviewCreate(BaseModel):
    book_id: int
    rating: int = Field(..., ge=1, le=5)
    review_text: str = Field(..., min_length=5)

class ReviewResponse(BaseModel):
    review_id: Optional[int] = None
    member_id: int
    member_name: Optional[str] = None
    book_id: int
    rating: int
    review_text: str
    sentiment_score: Optional[float] = None
    sentiment_label: Optional[str] = None
    review_date: date
    created_at: Optional[datetime] = None

# --- Admin Dashboard Stats ---
class AdminStatsResponse(BaseModel):
    total_books: int
    total_inventory_copies: int
    available_copies: int
    total_members: int
    active_loans: int
    overdue_loans: int
    total_fines_accrued: float
    total_fines_collected: float
    total_fines_pending: float
    popular_books: List[dict] = []
    trending_searches: List[dict] = []
    loans_by_category: List[dict] = []
    sentiment_breakdown: List[dict] = []
    total_searches: int = 0
    total_reviews: int = 0
    reservation_stats: dict = {}


# --- Reservation & Waitlist Schemas ---
class ReservationCreate(BaseModel):
    book_id: int


class ReservationResponse(BaseModel):
    reservation_id: int
    member_id: int
    book_id: int
    status: str
    reserved_at: datetime
    ready_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    fulfilled_at: Optional[datetime] = None
    cancelled_at: Optional[datetime] = None
    queue_position: Optional[int] = None
    hours_remaining: Optional[float] = None
    book_title: Optional[str] = None
    member_name: Optional[str] = None

    class Config:
        from_attributes = True


class BookReservationStatusResponse(BaseModel):
    book_id: int
    total_waiting: int
    my_reservation: Optional[ReservationResponse] = None
