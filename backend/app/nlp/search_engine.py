from datetime import datetime
from typing import List, Dict, Any, Optional
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.orm import Session
from app.nlp.preprocessor import preprocess_text, extract_keywords
from app.models.sql_models import Book, Category, Author, BookAuthor

class NLPSearchEngine:
    """
    NLP Natural Language Search Engine powered by Scikit-learn TF-IDF & Cosine Similarity.
    Ranks books against MongoDB book_metadata descriptions and tags.
    """
    def __init__(self):
        self.vectorizer = TfidfVectorizer(
            lowercase=True,
            stop_words="english",
            ngram_range=(1, 2) # Capture unigrams and bigrams
        )

    def search(
        self,
        query: str,
        db: Session,
        mongo_db,
        member_id: Optional[int] = None,
        top_k: int = 10
    ) -> List[Dict[str, Any]]:
        if not query or not query.strip():
            return []

        # 1. Fetch all book metadata documents from MongoDB
        metadata_cursor = list(mongo_db.book_metadata.find({}))
        if not metadata_cursor:
            return []

        book_ids = []
        corpus = []

        for doc in metadata_cursor:
            b_id = doc.get("_id")
            book_ids.append(b_id)

            # Build enriched corpus string from metadata fields
            desc = doc.get("description", "")
            tags = " ".join(doc.get("tags", []))
            keywords = " ".join(doc.get("keywords", []))
            tfidf_text = doc.get("tfidf_text", "")

            combined_text = f"{desc} {tags} {keywords} {tfidf_text}"
            preprocessed_doc = preprocess_text(combined_text)
            corpus.append(preprocessed_doc)

        if not corpus:
            return []

        # 2. Vectorize the corpus using TF-IDF
        try:
            tfidf_matrix = self.vectorizer.fit_transform(corpus)
        except Exception:
            # Fallback if empty vocabulary
            return []

        # 3. Preprocess and vectorize the user's natural language query
        clean_query = preprocess_text(query)
        if not clean_query:
            clean_query = query.lower()

        try:
            query_vector = self.vectorizer.transform([clean_query])
        except Exception:
            return []

        # 4. Compute Cosine Similarity between query vector and all book document vectors
        similarities = cosine_similarity(query_vector, tfidf_matrix).flatten()

        # 5. Rank books by similarity score
        ranked_indices = np.argsort(similarities)[::-1]

        results = []
        matched_book_ids = []

        for idx in ranked_indices:
            score = float(similarities[idx])
            # Only include relevant matches with positive similarity
            if score <= 0.001:
                break

            b_id = book_ids[idx]
            book = db.query(Book).filter(Book.book_id == b_id).first()
            if book:
                meta = metadata_cursor[idx]
                authors = (
                    db.query(Author)
                    .join(BookAuthor, Author.author_id == BookAuthor.author_id)
                    .filter(BookAuthor.book_id == book.book_id)
                    .order_by(BookAuthor.author_order)
                    .all()
                )
                results.append({
                    "book_id": book.book_id,
                    "title": book.title,
                    "isbn": book.isbn,
                    "category_name": book.category.category_name if book.category else "General",
                    "authors": [a.author_name for a in authors],
                    "publisher": book.publisher,
                    "available_copies": book.available_copies,
                    "similarity_score": round(score, 4),
                    "description": meta.get("description", ""),
                    "tags": meta.get("tags", []),
                    "avg_sentiment": meta.get("avg_sentiment", 0.0)
                })
                matched_book_ids.append(book.book_id)

            if len(results) >= top_k:
                break

        # 6. Log search event asynchronously into MongoDB search_logs
        try:
            extracted_kw = extract_keywords(query)
            mongo_db.search_logs.insert_one({
                "member_id": member_id,
                "query_text": query,
                "keywords": extracted_kw,
                "results_returned": matched_book_ids,
                "searched_at": datetime.utcnow()
            })
        except Exception:
            pass

        return results

nlp_search_engine = NLPSearchEngine()
