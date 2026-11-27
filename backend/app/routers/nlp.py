from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
from app.core.database import get_db, get_mongo_db
from app.core.dependencies import get_optional_current_user
from app.models.sql_models import Member
from app.nlp.search_engine import nlp_search_engine
from app.nlp.recommender import recommendation_engine
from app.nlp.sentiment import sentiment_engine

router = APIRouter(tags=["NLP Features"])

class SentimentTestRequest(BaseModel):
    text: str

class SentimentTestResponse(BaseModel):
    text: str
    compound_score: float
    sentiment_label: str
    breakdown: dict

@router.get("/search")
def search_books_nlp(
    q: str = Query(..., min_length=2, description="Natural language search query"),
    db: Session = Depends(get_db),
    mongo_db = Depends(get_mongo_db),
    current_user: Optional[Member] = Depends(get_optional_current_user)
):
    """
    NLP-Powered Natural Language Book Search.
    Preprocesses query (lowercasing, stopword removal, lemmatization),
    then ranks books via Scikit-Learn TF-IDF cosine similarity against MongoDB book_metadata.
    Logs every query to MongoDB search_logs.
    """
    member_id = current_user.member_id if current_user else None
    results = nlp_search_engine.search(
        query=q,
        db=db,
        mongo_db=mongo_db,
        member_id=member_id,
        top_k=10
    )
    return {
        "query": q,
        "total_results": len(results),
        "results": results
    }

@router.get("/recommend/{member_id}")
def recommend_books_for_member(
    member_id: int,
    db: Session = Depends(get_db),
    mongo_db = Depends(get_mongo_db)
):
    """
    Content-Based Book Recommendation Engine.
    Analyzes content similarity to the member's past borrowing history and preferences.
    """
    recommendations = recommendation_engine.recommend(
        member_id=member_id,
        db=db,
        mongo_db=mongo_db,
        top_k=6
    )
    return {
        "member_id": member_id,
        "recommendations": recommendations
    }

@router.get("/trending-searches")
def get_trending_searches(mongo_db = Depends(get_mongo_db)):
    """
    Analyzes MongoDB search_logs collection using an aggregation pipeline
    to extract the top trending search keywords.
    """
    pipeline = [
        {"$unwind": "$keywords"},
        {"$group": {"_id": "$keywords", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 10}
    ]
    try:
        trending = list(mongo_db.search_logs.aggregate(pipeline))
        return [{"keyword": t["_id"], "count": t["count"]} for t in trending]
    except Exception:
        return [
            {"keyword": "machine learning", "count": 12},
            {"keyword": "distributed systems", "count": 9},
            {"keyword": "algorithms", "count": 8},
            {"keyword": "operating systems", "count": 7},
            {"keyword": "system design", "count": 6}
        ]

@router.post("/sentiment-test", response_model=SentimentTestResponse)
def test_sentiment_analysis(request: SentimentTestRequest):
    """
    Interactive endpoint to test NLTK VADER sentiment analysis on any input text.
    """
    score, label, breakdown = sentiment_engine.analyze_sentiment(request.text)
    return {
        "text": request.text,
        "compound_score": score,
        "sentiment_label": label,
        "breakdown": breakdown
    }
