from typing import List, Dict, Any
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.orm import Session
from app.nlp.preprocessor import preprocess_text
from app.models.sql_models import Loan, Book, Category, Author, BookAuthor

class RecommendationEngine:
    """
    Content-Based Book Recommendation Engine.
    Recommends unborrowed books by analyzing TF-IDF cosine similarity against
    the member's historical borrowing profile and preferences.
    """
    def __init__(self):
        self.vectorizer = TfidfVectorizer(
            lowercase=True,
            stop_words="english",
            ngram_range=(1, 2)
        )

    def recommend(
        self,
        member_id: int,
        db: Session,
        mongo_db,
        top_k: int = 6
    ) -> List[Dict[str, Any]]:
        # 1. Fetch user's borrowed books from MySQL LOAN
        past_loans = db.query(Loan).filter(Loan.member_id == member_id).all()
        borrowed_book_ids = list(set([l.book_id for l in past_loans]))

        # Also check MongoDB user_preferences reading history
        user_pref = mongo_db.user_preferences.find_one({"_id": member_id}) or {}
        pref_history = user_pref.get("reading_history", [])
        borrowed_book_ids = list(set(borrowed_book_ids + pref_history))

        # 2. Fetch all book metadata
        all_meta = list(mongo_db.book_metadata.find({}))
        if not all_meta:
            return []

        book_ids = []
        corpus = []
        meta_dict = {}

        for doc in all_meta:
            b_id = doc.get("_id")
            book_ids.append(b_id)
            meta_dict[b_id] = doc

            desc = doc.get("description", "")
            tags = " ".join(doc.get("tags", []))
            keywords = " ".join(doc.get("keywords", []))
            combined = preprocess_text(f"{desc} {tags} {keywords} {doc.get('tfidf_text', '')}")
            corpus.append(combined)

        try:
            tfidf_matrix = self.vectorizer.fit_transform(corpus)
        except Exception:
            return []

        # If member has borrowing history, build user interest vector
        borrowed_indices = [i for i, b_id in enumerate(book_ids) if b_id in borrowed_book_ids]

        if borrowed_indices:
            # Average vector representing member's historical interests
            user_profile_vec = np.asarray(tfidf_matrix[borrowed_indices].mean(axis=0))
            similarities = cosine_similarity(user_profile_vec, tfidf_matrix).flatten()
            ranked_indices = np.argsort(similarities)[::-1]

            recommendations = []
            for idx in ranked_indices:
                b_id = book_ids[idx]
                # Exclude books the user has already read
                if b_id in borrowed_book_ids:
                    continue

                score = float(similarities[idx])
                book = db.query(Book).filter(Book.book_id == b_id).first()
                if book:
                    authors = (
                        db.query(Author)
                        .join(BookAuthor, Author.author_id == BookAuthor.author_id)
                        .filter(BookAuthor.book_id == book.book_id)
                        .order_by(BookAuthor.author_order)
                        .all()
                    )
                    recommendations.append({
                        "book_id": book.book_id,
                        "title": book.title,
                        "isbn": book.isbn,
                        "category_name": book.category.category_name if book.category else "General",
                        "authors": [a.author_name for a in authors],
                        "available_copies": book.available_copies,
                        "similarity_score": round(score, 4),
                        "recommendation_reason": "Based on books you previously borrowed and enjoyed",
                        "tags": meta_dict[b_id].get("tags", []),
                        "avg_sentiment": meta_dict[b_id].get("avg_sentiment", 0.0)
                    })

                if len(recommendations) >= top_k:
                    break

            return recommendations

        # Cold Start Fallback: Recommend highest-rated popular books
        cold_start_books = (
            db.query(Book)
            .order_by(Book.available_copies.desc())
            .limit(top_k)
            .all()
        )
        recommendations = []
        for book in cold_start_books:
            b_id = book.book_id
            meta = meta_dict.get(b_id, {})
            authors = (
                db.query(Author)
                .join(BookAuthor, Author.author_id == BookAuthor.author_id)
                .filter(BookAuthor.book_id == book.book_id)
                .order_by(BookAuthor.author_order)
                .all()
            )
            recommendations.append({
                "book_id": book.book_id,
                "title": book.title,
                "isbn": book.isbn,
                "category_name": book.category.category_name if book.category else "General",
                "authors": [a.author_name for a in authors],
                "available_copies": book.available_copies,
                "similarity_score": 1.0,
                "recommendation_reason": "Popular library recommendation for new members",
                "tags": meta.get("tags", []),
                "avg_sentiment": meta.get("avg_sentiment", 0.0)
            })

        return recommendations

recommendation_engine = RecommendationEngine()
