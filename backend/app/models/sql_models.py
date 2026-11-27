from sqlalchemy import Column, Integer, String, Text, Date, DateTime, Numeric, ForeignKey, CheckConstraint, UniqueConstraint
from sqlalchemy.orm import relationship
from datetime import datetime, date
from app.core.database import Base

class Category(Base):
    __tablename__ = "CATEGORY"

    category_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    category_name = Column(String(100), unique=True, nullable=False)
    description = Column(String(255), nullable=True)

    books = relationship("Book", back_populates="category")

class Author(Base):
    __tablename__ = "AUTHOR"

    author_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    author_name = Column(String(150), nullable=False, index=True)
    nationality = Column(String(100), nullable=True)

    book_authors = relationship("BookAuthor", back_populates="author")

class Book(Base):
    __tablename__ = "BOOK"

    book_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    title = Column(String(255), nullable=False, index=True)
    isbn = Column(String(20), unique=True, nullable=False, index=True)
    publisher = Column(String(150), nullable=False)
    category_id = Column(Integer, ForeignKey("CATEGORY.category_id", ondelete="RESTRICT", onupdate="CASCADE"), nullable=False)
    total_copies = Column(Integer, nullable=False, default=1)
    available_copies = Column(Integer, nullable=False, default=1)

    category = relationship("Category", back_populates="books")
    book_authors = relationship("BookAuthor", back_populates="book", cascade="all, delete-orphan")
    loans = relationship("Loan", back_populates="book")
    reviews = relationship("Review", back_populates="book")

class BookAuthor(Base):
    __tablename__ = "BOOK_AUTHOR"

    book_id = Column(Integer, ForeignKey("BOOK.book_id", ondelete="CASCADE", onupdate="CASCADE"), primary_key=True)
    author_id = Column(Integer, ForeignKey("AUTHOR.author_id", ondelete="RESTRICT", onupdate="CASCADE"), primary_key=True)
    author_order = Column(Integer, nullable=False, default=1)

    book = relationship("Book", back_populates="book_authors")
    author = relationship("Author", back_populates="book_authors")

class Member(Base):
    __tablename__ = "MEMBER"

    member_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(150), nullable=False)
    email = Column(String(150), unique=True, nullable=False, index=True)
    phone_number = Column(String(25), nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(30), nullable=False, default="member") # 'admin', 'librarian', 'member'
    join_date = Column(Date, nullable=False, default=date.today)

    loans = relationship("Loan", back_populates="member")
    reviews = relationship("Review", back_populates="member")

class Loan(Base):
    __tablename__ = "LOAN"

    loan_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    member_id = Column(Integer, ForeignKey("MEMBER.member_id", ondelete="RESTRICT", onupdate="CASCADE"), nullable=False)
    book_id = Column(Integer, ForeignKey("BOOK.book_id", ondelete="RESTRICT", onupdate="CASCADE"), nullable=False)
    issue_date = Column(Date, nullable=False, default=date.today)
    due_date = Column(Date, nullable=False)
    return_date = Column(Date, nullable=True)
    status = Column(String(30), nullable=False, default="issued") # 'issued', 'returned', 'overdue'

    member = relationship("Member", back_populates="loans")
    book = relationship("Book", back_populates="loans")
    fine_payment = relationship("FinePayment", back_populates="loan", uselist=False, cascade="all, delete-orphan")

class FinePayment(Base):
    __tablename__ = "FINE_PAYMENT"

    payment_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    loan_id = Column(Integer, ForeignKey("LOAN.loan_id", ondelete="CASCADE", onupdate="CASCADE"), unique=True, nullable=False)
    amount = Column(Numeric(10, 2), nullable=False, default=0.00)
    paid_status = Column(String(30), nullable=False, default="pending") # 'pending', 'paid', 'waived'
    payment_date = Column(Date, nullable=True)

    loan = relationship("Loan", back_populates="fine_payment")

class Review(Base):
    __tablename__ = "REVIEW"

    review_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    member_id = Column(Integer, ForeignKey("MEMBER.member_id", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    book_id = Column(Integer, ForeignKey("BOOK.book_id", ondelete="CASCADE", onupdate="CASCADE"), nullable=False)
    rating = Column(Integer, nullable=False)
    review_date = Column(Date, nullable=False, default=date.today)

    member = relationship("Member", back_populates="reviews")
    book = relationship("Book", back_populates="reviews")


class Reservation(Base):
    __tablename__ = "RESERVATION"

    reservation_id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    member_id = Column(Integer, ForeignKey("MEMBER.member_id", ondelete="CASCADE", onupdate="CASCADE"), nullable=False, index=True)
    book_id = Column(Integer, ForeignKey("BOOK.book_id", ondelete="CASCADE", onupdate="CASCADE"), nullable=False, index=True)
    status = Column(String(20), nullable=False, default="waiting", index=True)
    reserved_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    ready_at = Column(DateTime, nullable=True)
    expires_at = Column(DateTime, nullable=True)
    fulfilled_at = Column(DateTime, nullable=True)
    cancelled_at = Column(DateTime, nullable=True)

    member = relationship("Member")
    book = relationship("Book")
