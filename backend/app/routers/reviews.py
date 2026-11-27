from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import date, datetime
from typing import List
from app.core.database import get_db, get_mongo_db
from app.core.dependencies import get_current_user
from app.models.sql_models import Review, Book, Member
from app.models.schemas import ReviewCreate, ReviewResponse
from app.nlp.sentiment import sentiment_engine

router = APIRouter(prefix="/reviews", tags=["Reviews & Sentiment"])

@router.post("", response_model=ReviewResponse, status_code=status.HTTP_201_CREATED)
def add_review(
    review_in: ReviewCreate,
    db: Session = Depends(get_db),
    mongo_db = Depends(get_mongo_db),
    current_user: Member = Depends(get_current_user)
):
    """
    Submits a new book review.
    Demonstrates HYBRID SQL + NoSQL dual-write:
    - MySQL: Stores structured rating and unique member/book relation in `REVIEW`
    - MongoDB: Stores full-text commentary and sentiment score in `reviews_text`
    """
    # Verify book exists
    book = db.query(Book).filter(Book.book_id == review_in.book_id).first()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")

    # Check for existing review (MySQL UNIQUE constraint member_id, book_id)
    existing = db.query(Review).filter(
        Review.member_id == current_user.member_id,
        Review.book_id == review_in.book_id
    ).first()

    sentiment_score, sentiment_label, _ = sentiment_engine.analyze_sentiment(review_in.review_text)

    try:
        if existing:
            existing.rating = review_in.rating
            existing.review_date = date.today()
            db.flush()
            review_id = existing.review_id

            mongo_db.reviews_text.update_one(
                {"member_id": current_user.member_id, "book_id": review_in.book_id},
                {
                    "$set": {
                        "review_text": review_in.review_text,
                        "sentiment_score": sentiment_score,
                        "sentiment_label": sentiment_label,
                        "created_at": datetime.utcnow()
                    }
                },
                upsert=True
            )
        else:
            new_review = Review(
                member_id=current_user.member_id,
                book_id=review_in.book_id,
                rating=review_in.rating,
                review_date=date.today()
            )
            db.add(new_review)
            db.flush()
            review_id = new_review.review_id

            mongo_db.reviews_text.insert_one({
                "member_id": current_user.member_id,
                "book_id": review_in.book_id,
                "review_text": review_in.review_text,
                "sentiment_score": sentiment_score,
                "sentiment_label": sentiment_label,
                "created_at": datetime.utcnow()
            })

        # Commit MySQL only after MongoDB write succeeds
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Review dual-write failed (rolled back): {str(e)}")

    # Update average sentiment in book_metadata
    all_scores = [
        r.get("sentiment_score", 0.0)
        for r in mongo_db.reviews_text.find({"book_id": review_in.book_id})
    ]
    if all_scores:
        avg_sentiment = round(sum(all_scores) / len(all_scores), 2)
        mongo_db.book_metadata.update_one(
            {"_id": review_in.book_id},
            {"$set": {"avg_sentiment": avg_sentiment}}
        )

    return {
        "review_id": review_id,
        "member_id": current_user.member_id,
        "member_name": current_user.name,
        "book_id": review_in.book_id,
        "rating": review_in.rating,
        "review_text": review_in.review_text,
        "sentiment_score": sentiment_score,
        "sentiment_label": sentiment_label,
        "review_date": date.today(),
        "created_at": datetime.utcnow()
    }

@router.get("/book/{book_id}", response_model=List[ReviewResponse])
def get_book_reviews(
    book_id: int,
    db: Session = Depends(get_db),
    mongo_db = Depends(get_mongo_db)
):
    """
    Fetches all reviews for a book, joining relational ratings and names 
    with MongoDB full-text commentary and sentiment scores.
    """
    sql_reviews = db.query(Review).filter(Review.book_id == book_id).all()
    if not sql_reviews:
        return []

    results = []
    for r in sql_reviews:
        # Match with MongoDB review comment
        mongo_doc = mongo_db.reviews_text.find_one({
            "member_id": r.member_id,
            "book_id": book_id
        }) or {}

        results.append({
            "review_id": r.review_id,
            "member_id": r.member_id,
            "member_name": r.member.name if r.member else f"Member #{r.member_id}",
            "book_id": r.book_id,
            "rating": r.rating,
            "review_text": mongo_doc.get("review_text", "No written review comment provided."),
            "sentiment_score": mongo_doc.get("sentiment_score", 0.0),
            "sentiment_label": mongo_doc.get("sentiment_label", "neutral"),
            "review_date": r.review_date,
            "created_at": mongo_doc.get("created_at")
        })

    return results
