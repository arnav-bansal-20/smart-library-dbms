# Project Status Report — Smart Library Management System with NLP-Powered Search

**Generated:** November 25, 2026  
**Workspace:** `/Users/arnavbansal/Desktop/DBMS`

---

## 1. Original Prompt Summary

You asked to build a **"Smart Library Management System with NLP-Powered Search"** as a college DBMS lab project, executed in **7 sequential phases** (stopping after each phase for review):

* **Hard Constraints:**
  * No PHP anywhere.
  * Integrate **both** SQL (**MySQL 8**) and NoSQL (**MongoDB**).
  * Include an **NLP component** (natural language book search + review sentiment analysis + recommendations).
  * ER diagram with **at least 7 entity types**.
  * Clean, commented, beginner-friendly code for 2–3 students to present.
* **Tech Stack:**
  * **Backend:** Python 3.11+ with FastAPI, SQLAlchemy / mysql-connector-python, PyMongo, JWT auth (`admin`, `librarian`, `member`), `.env` + `.env.example`.
  * **NLP:** `scikit-learn` (TF-IDF + cosine similarity) and `NLTK VADER` for sentiment.
  * **Frontend:** React (Vite) with plain CSS or Tailwind.
  * **Infrastructure:** `docker-compose.yml` for MySQL + MongoDB.
* **Database & Feature Scope:**
  * **MySQL (3NF):** 9 tables (`Member`, `Book`, `Author`, `Book_Author`, `Category`, `Loan`, `Fine_Payment`, `Review`, `Reservation`), constraints/indexes, triggers (Rs. 2/day late fine, `available_copies` auto-update), stored procedures (`expire_book_reservations`, `issue_book`, `return_book`), 3 views (`overdue_books_view`, `member_loan_summary_view`, `popular_books_view`), 5+ showcase queries, and seed data (38 books, 16 members, 18 authors).
  * **MongoDB:** 6 collections (`book_metadata`, `reviews_text`, `search_logs`, `user_preferences`, `audit_logs`, `notification_logs`), indexes (including text index), seed data, and SQL vs. NoSQL rationale.
  * **Frontend Pages:** Login/Register, Book Catalog with smart search, Book Detail (reviews + sentiment badge), My Loans & Fines, Recommendations, Librarian Panel (issue/return, manage books), Admin Dashboard with simple charts.
  * **Phase 7:** Testing, `README.md`, "DBMS Concepts Demonstrated" mapping, and Viva Q&A notes.

---

## 2. What We Have Achieved

### Phase 1: Project Scaffold, Docker & MySQL 3NF Schema + Seed Data
* **[docker-compose.yml](docker-compose.yml)**: Configured `mysql:8.0` and `mongo:7.0` services with healthchecks, persistent volumes, and automatic initialization script mounts.
* **[.env.example](.env.example)**: Environment template for MySQL, MongoDB, JWT, CORS, and library business rules.
* **[database/schema.sql](database/schema.sql)**: 8-table 3NF relational schema (`CATEGORY`, `AUTHOR`, `BOOK`, `BOOK_AUTHOR`, `MEMBER`, `LOAN`, `FINE_PAYMENT`, `REVIEW`) aligned with your uploaded Chen ER and Schema diagrams, complete with PKs, FKs, `UNIQUE`, `CHECK`, and B+ tree indexes.
* **[database/seed_data.sql](database/seed_data.sql)**: Seeded 8 categories, 14 authors, 32 books, 36 `BOOK_AUTHOR` mappings, 12 members (`admin`, `librarian`, `member`), 17 loans, 4 fine payments, and 10 reviews.
* **[docs/er_diagram.md](docs/er_diagram.md)**: Mermaid ER diagram, hybrid SQL+NoSQL flow, and 3NF normalization rationale.

### Phase 2: Advanced MySQL Features
* **[database/triggers.sql](database/triggers.sql)**: 3 triggers (`trg_after_loan_insert_decrement_copies`, `trg_after_loan_update_increment_copies`, `trg_after_loan_update_calculate_fine` at Rs. 2.00/day).
* **[database/procedures.sql](database/procedures.sql)**: Transactional `issue_book` (enforces max 3 active loans, no unpaid fines, stock check with `FOR UPDATE`) and `return_book`.
* **[database/views.sql](database/views.sql)**: `overdue_books_view`, `member_loan_summary_view`, and `popular_books_view`.
* **[database/sample_queries.sql](database/sample_queries.sql)**: 5 showcase queries using multi-table `JOIN`s + `GROUP_CONCAT`, `NOT EXISTS`, `GROUP BY`/`HAVING`, `DENSE_RANK()` CTE window functions, and financial aggregates.
* **[database/test_phase2.sql](database/test_phase2.sql)**: SQL test script covering triggers, procedures, and views.

### Phase 3: MongoDB Setup & Document Layer
* **[database/mongo_setup.js](database/mongo_setup.js)**: Created and seeded `book_metadata` (all 32 books), `reviews_text`, `search_logs`, and `user_preferences`, with weighted `$text` index and compound/secondary indexes.
* **[docs/nosql_vs_sql_tradeoffs.md](docs/nosql_vs_sql_tradeoffs.md)**: Architectural justification for storing each collection in NoSQL rather than SQL.

### Phase 4: FastAPI Backend Core
* **[backend/requirements.txt](backend/requirements.txt)**, **[backend/app/config.py](backend/app/config.py)**, **[backend/app/main.py](backend/app/main.py)**: App entry point with CORS and Swagger (`/docs`).
* **[backend/app/core/](backend/app/core/database.py)**: SQLAlchemy + PyMongo connections, bcrypt + JWT security (`security.py`), and RBAC (`dependencies.py`).
* **[backend/app/models/](backend/app/models/sql_models.py)**: ORM models and Pydantic v2 schemas (`schemas.py`).
* **[backend/app/routers/](backend/app/routers/auth.py)**: Implemented `auth.py`, `books.py` (CRUD + filters), `loans.py` (calls stored procedures + reads `overdue_books_view`), `fines.py`, `reviews.py` (dual-write MySQL + MongoDB), and `admin.py`. Syntax-verified via `py_compile`.

### Phase 5: NLP Module & Endpoints
* **[backend/app/nlp/preprocessor.py](backend/app/nlp/preprocessor.py)**: Lowercasing, punctuation removal, stopword removal, and rule-based lemmatization.
* **[backend/app/nlp/search_engine.py](backend/app/nlp/search_engine.py)**: `scikit-learn` `TfidfVectorizer` + `cosine_similarity` ranking top 10 books and logging queries to MongoDB `search_logs`.
* **[backend/app/nlp/sentiment.py](backend/app/nlp/sentiment.py)**: NLTK VADER sentiment analysis (with offline lexicon fallback), wired into `POST /api/reviews`.
* **[backend/app/nlp/recommender.py](backend/app/nlp/recommender.py)**: Content-based "Books you may like" engine using TF-IDF similarity over member loan history.
* **[backend/app/routers/nlp.py](backend/app/routers/nlp.py)**: Endpoints `/api/search`, `/api/recommend/{member_id}`, `/api/trending-searches`, `/api/sentiment-test`.
* **[backend/test_nlp.py](backend/test_nlp.py)**: Unit test script verified passing for preprocessor and sentiment scorer.

### Phase 6: React (Vite) Frontend
* **[frontend/src/App.jsx](frontend/src/App.jsx)**, **[frontend/src/api/client.js](frontend/src/api/client.js)**, **[frontend/src/context/AuthContext.jsx](frontend/src/context/AuthContext.jsx)**, **[frontend/src/components/Navbar.jsx](frontend/src/components/Navbar.jsx)**.
* **Pages Implemented:** `AuthPage.jsx`, `CatalogPage.jsx` (smart NLP search + relevance scores + category pills), `BookDetailPage.jsx` (reviews + VADER sentiment badges + borrow button), `MyLoansPage.jsx` (loans + pay fine), `RecommendationsPage.jsx`, `LibrarianPage.jsx` (issue/return + overdue view), and `AdminDashboardPage.jsx` (KPI cards, popular books, trending searches, member summary).
* Production bundle verified with `npm run build` (`dist/` built cleanly).

### Phase 7: Documentation & Viva Prep
* **[README.md](README.md)**
* **[docs/dbms_concepts_mapping.md](docs/dbms_concepts_mapping.md)**
* **[docs/viva_qa_notes.md](docs/viva_qa_notes.md)**
* **[docs/demonstration_guide.md](docs/demonstration_guide.md)**

---

## 3. What Is Left (Remaining Work & Verification)

1. **Live Database & Backend Execution (Not Yet Run):**
   * `docker compose up -d` could not be run from this environment, so `schema.sql`, `seed_data.sql`, `triggers.sql`, `procedures.sql`, `views.sql`, `test_phase2.sql`, and `mongo_setup.js` have **not yet been executed against live MySQL 8 and MongoDB 7 containers**.
   * Create a `.env` file from `.env.example` (`cp .env.example .env`).
   * Create a Python virtual environment, install `backend/requirements.txt` (notably `nltk`, `pymysql`, `pymongo`, `sqlalchemy`, `fastapi`, `uvicorn`, `passlib`, `python-jose`), and start FastAPI (`uvicorn app.main:app --reload --port 8000`).
2. **Verify Seeded Bcrypt Password Hash in `seed_data.sql`:**
   * The bcrypt hash currently in `database/seed_data.sql` (`$2b$12$L7R6d3Jk...`) should be verified or regenerated with `passlib` for `password123` so that the 1-click **Demo Roles** login buttons work immediately against a live MySQL database.
3. **Frontend Feature Gaps vs. Prompt:**
   * **Librarian Book Management UI:** `backend/app/routers/books.py` implements `POST`, `PUT`, and `DELETE /api/books`, but [frontend/src/pages/LibrarianPage.jsx](frontend/src/pages/LibrarianPage.jsx) currently only has Issue/Return and Overdue Loans—it does **not** yet have an Add/Edit/Delete Book form.
   * **Admin Dashboard Charts:** [frontend/src/pages/AdminDashboardPage.jsx](frontend/src/pages/AdminDashboardPage.jsx) currently renders KPI cards and tables, but does **not** yet include visual charts (e.g., bar/donut charts for loans by category or trending searches).
4. **End-to-End Automated API Tests:**
   * Only `backend/test_nlp.py` (standalone preprocessor/sentiment check) and `database/test_phase2.sql` exist. An automated `pytest` suite testing all FastAPI routes (auth, books, loans, fines, reviews, search, recommend) end-to-end is not yet written.
