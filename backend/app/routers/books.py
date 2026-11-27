from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from typing import List, Optional
from app.core.database import get_db, get_mongo_db
from app.core.dependencies import get_current_user, require_role
from app.core.audit import log_audit_event
from app.models.sql_models import Book, Category, Author, BookAuthor, Review, Member, Loan
from app.models.schemas import (
    BookResponse, BookCreate, BookUpdate, CategoryResponse, AuthorResponse
)

router = APIRouter(prefix="/books", tags=["Books & Catalog"])

def format_book_response(book: Book, db: Session, mongo_db) -> dict:
    """Helper to merge MySQL relational data with MongoDB metadata and ratings."""
    # Fetch co-authors
    authors = (
        db.query(Author)
        .join(BookAuthor, Author.author_id == BookAuthor.author_id)
        .filter(BookAuthor.book_id == book.book_id)
        .order_by(BookAuthor.author_order)
        .all()
    )
    
    # Calculate average rating and review count from MySQL
    rating_stats = (
        db.query(
            func.coalesce(func.avg(Review.rating), 0.0).label("avg_rating"),
            func.count(Review.review_id).label("total_reviews")
        )
        .filter(Review.book_id == book.book_id)
        .first()
    )
    avg_rating = round(float(rating_stats[0]), 2) if rating_stats else 0.0
    total_reviews = int(rating_stats[1]) if rating_stats else 0

    # Retrieve MongoDB metadata if present
    meta = mongo_db.book_metadata.find_one({"_id": book.book_id}) or {}
    avg_sentiment = meta.get("avg_sentiment")

    return {
        "book_id": book.book_id,
        "title": book.title,
        "isbn": book.isbn,
        "publisher": book.publisher,
        "category_id": book.category_id,
        "total_copies": book.total_copies,
        "available_copies": book.available_copies,
        "category": book.category,
        "authors": authors,
        "average_rating": avg_rating,
        "total_reviews": total_reviews,
        "avg_sentiment": avg_sentiment
    }

@router.get("", response_model=List[BookResponse])
def get_books(
    category_id: Optional[int] = None,
    author_id: Optional[int] = None,
    search: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    mongo_db = Depends(get_mongo_db)
):
    """Retrieves books with optional filtering by category, author, or keyword search."""
    query = db.query(Book)

    if category_id:
        query = query.filter(Book.category_id == category_id)

    if author_id:
        query = query.join(BookAuthor).filter(BookAuthor.author_id == author_id)

    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            or_(
                Book.title.ilike(search_filter),
                Book.isbn.ilike(search_filter),
                Book.publisher.ilike(search_filter)
            )
        )

    books = query.offset(skip).limit(limit).all()
    return [format_book_response(b, db, mongo_db) for b in books]

@router.get("/categories", response_model=List[CategoryResponse])
def get_categories(db: Session = Depends(get_db)):
    """Lists all book categories."""
    return db.query(Category).order_by(Category.category_name).all()

@router.get("/authors", response_model=List[AuthorResponse])
def get_authors(db: Session = Depends(get_db)):
    """Lists all registered authors."""
    return db.query(Author).order_by(Author.author_name).all()

@router.get("/{book_id}")
def get_book_detail(
    book_id: int, 
    db: Session = Depends(get_db),
    mongo_db = Depends(get_mongo_db)
):
    """Fetches complete book detail merging MySQL relational data with MongoDB metadata."""
    book = db.query(Book).filter(Book.book_id == book_id).first()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    
    response = format_book_response(book, db, mongo_db)
    # Add rich MongoDB metadata for details view
    meta = mongo_db.book_metadata.find_one({"_id": book_id}) or {}
    response["description"] = meta.get("description", "No description available.")
    response["tags"] = meta.get("tags", [])
    response["keywords"] = meta.get("keywords", [])
    return response

@router.post("", response_model=BookResponse, status_code=status.HTTP_201_CREATED)
def create_book(
    book_in: BookCreate,
    db: Session = Depends(get_db),
    mongo_db = Depends(get_mongo_db),
    current_user: Member = Depends(require_role(["admin", "librarian"]))
):
    """Adds a new book to the catalog (Admin & Librarian only)."""
    # Check ISBN uniqueness
    if db.query(Book).filter(Book.isbn == book_in.isbn).first():
        raise HTTPException(status_code=400, detail="A book with this ISBN already exists.")
    
    # Check Category exists
    if not db.query(Category).filter(Category.category_id == book_in.category_id).first():
        raise HTTPException(status_code=400, detail="Specified category does not exist.")

    new_book = Book(
        title=book_in.title,
        isbn=book_in.isbn,
        publisher=book_in.publisher,
        category_id=book_in.category_id,
        total_copies=book_in.total_copies,
        available_copies=book_in.total_copies
    )
    db.add(new_book)
    db.flush()  # Assigns book_id inside open transaction before MongoDB sync

    # Link authors
    for order, author_id in enumerate(book_in.author_ids, start=1):
        if db.query(Author).filter(Author.author_id == author_id).first():
            db.add(BookAuthor(book_id=new_book.book_id, author_id=author_id, author_order=order))

    # Synchronized dual-write: write MongoDB metadata BEFORE committing MySQL
    try:
        mongo_db.book_metadata.insert_one({
            "_id": new_book.book_id,
            "description": f"{new_book.title} published by {new_book.publisher}.",
            "tags": [],
            "keywords": [],
            "tfidf_text": new_book.title.lower(),
            "avg_sentiment": 0.0
        })
        db.commit()
        db.refresh(new_book)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to sync book to MongoDB: {str(e)}")

    log_audit_event(
        mongo_db,
        action="CREATE_BOOK",
        actor_id=current_user.member_id,
        actor_email=current_user.email,
        actor_role=current_user.role,
        target_type="BOOK",
        target_id=new_book.book_id,
        details=f"Added '{new_book.title}' (ISBN: {new_book.isbn})",
    )
    return format_book_response(new_book, db, mongo_db)

@router.put("/{book_id}", response_model=BookResponse)
def update_book(
    book_id: int,
    book_in: BookUpdate,
    db: Session = Depends(get_db),
    mongo_db = Depends(get_mongo_db),
    current_user: Member = Depends(require_role(["admin", "librarian"]))
):
    """Updates book details and stock copies (Admin & Librarian only)."""
    book = db.query(Book).filter(Book.book_id == book_id).first()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")

    if book_in.title is not None:
        book.title = book_in.title
    if book_in.publisher is not None:
        book.publisher = book_in.publisher
    if book_in.category_id is not None:
        book.category_id = book_in.category_id
    if book_in.total_copies is not None:
        delta = book_in.total_copies - book.total_copies
        book.total_copies = book_in.total_copies
        book.available_copies = max(0, book.available_copies + delta)
    if book_in.available_copies is not None:
        book.available_copies = book_in.available_copies

    if book_in.author_ids is not None:
        db.query(BookAuthor).filter(BookAuthor.book_id == book_id).delete()
        for order, author_id in enumerate(book_in.author_ids, start=1):
            db.add(BookAuthor(book_id=book_id, author_id=author_id, author_order=order))

    db.commit()
    db.refresh(book)
    log_audit_event(
        mongo_db,
        action="UPDATE_BOOK",
        actor_id=current_user.member_id,
        actor_email=current_user.email,
        actor_role=current_user.role,
        target_type="BOOK",
        target_id=book_id,
        details=f"Updated '{book.title}' (total_copies={book.total_copies})",
    )
    return format_book_response(book, db, mongo_db)

@router.delete("/{book_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_book(
    book_id: int,
    db: Session = Depends(get_db),
    mongo_db = Depends(get_mongo_db),
    current_user: Member = Depends(require_role(["admin", "librarian"]))
):
    """Deletes a book from the catalog (Admin & Librarian only)."""
    book = db.query(Book).filter(Book.book_id == book_id).first()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")

    # Check for active loans
    active_loans = db.query(Loan).filter(
        Loan.book_id == book_id,
        Loan.status.in_(["issued", "overdue"])
    ).count()
    if active_loans > 0:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete book: There are {active_loans} active loans currently borrowing this book."
        )

    book_title = book.title
    try:
        db.delete(book)
        db.flush()
        mongo_db.book_metadata.delete_one({"_id": book_id})
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to delete book across databases: {str(e)}")

    log_audit_event(
        mongo_db,
        action="DELETE_BOOK",
        actor_id=current_user.member_id,
        actor_email=current_user.email,
        actor_role=current_user.role,
        target_type="BOOK",
        target_id=book_id,
        details=f"Deleted '{book_title}'",
    )
    return None
