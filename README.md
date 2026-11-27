# Smart Library Management System with NLP-Powered Search

A comprehensive, production-grade College DBMS Lab Project integrating **MySQL 8.0 (ACID Relational Core in 3NF)**, **MongoDB 7.0 (NoSQL Document Layer)**, **FastAPI (Python 3.11+)**, and a modern **React (Vite) Frontend** with Machine Learning & NLP algorithms.

---

## 🌟 Key Highlights & Hard Constraints Satisfied
- **Zero PHP**: 100% modern Python (FastAPI) and React (Vite).
- **Dual Database Architecture**: Structured transactional data in MySQL 8; unstructured full-text, logs, and metadata in MongoDB 7.
- **Complete 3NF Schema**: 9 normalized tables (`CATEGORY`, `AUTHOR`, `BOOK`, `BOOK_AUTHOR`, `MEMBER`, `LOAN`, `FINE_PAYMENT`, `REVIEW`, `RESERVATION`) with Primary Keys, Foreign Keys, Unique, and Domain Check constraints.
- **Advanced MySQL Features**: Triggers (automatic stock management and late fine calculation), ACID Stored Procedures (`issue_book`, `return_book`), and Views (`overdue_books_view`, `popular_books_view`, `member_loan_summary_view`).
- **NLP Component**:
  - Conversational natural language book search via **Scikit-learn TF-IDF + Cosine Similarity**.
  - **NLTK VADER** review sentiment analysis with polarity scoring.
  - Content-based personalized recommendations based on member borrow history.
- **JWT Authentication with RBAC**: Pre-configured roles (`admin`, `librarian`, `member`) with 1-click presentation demo switching.

---

## 📁 Repository Structure

```text
DBMS/
├── docker-compose.yml          # MySQL 8.0 & MongoDB 7.0 container configuration
├── .env.example                # Centralized environment configuration
├── database/
│   ├── schema.sql              # MySQL DDL (8 tables, 3NF normalized, constraints, indexes)
│   ├── seed_data.sql           # Seed data (32 books, 14 authors, 12 members, initial loans)
│   ├── triggers.sql            # Triggers for stock decrement/increment & overdue fine calculation
│   ├── procedures.sql          # Stored procedures (issue_book, return_book) with ACID checks
│   ├── views.sql               # overdue_books_view, member_loan_summary_view, popular_books_view
│   ├── sample_queries.sql      # 5 showcase queries (JOINs, anti-joins, GROUP BY/HAVING, CTE/Window)
│   ├── migrations/             # Additive SQL migrations & rollback scripts (001_add_reservations.sql)
│   ├── reset_demo.sh           # One-command reset for MySQL + MongoDB demo state
│   ├── test_phase2.sql         # Test verification script for triggers, procedures, and views
│   └── mongo_setup.js          # MongoDB setup & seed script (collections, text indexes, metadata)
├── backend/
│   ├── requirements.txt        # Backend dependencies (FastAPI, SQLAlchemy, PyMongo, scikit-learn, NLTK)
│   ├── test_nlp.py             # NLP unit verification script
│   └── app/
│       ├── main.py             # FastAPI entry point & OpenAPI documentation
│       ├── config.py           # Configuration settings
│       ├── core/               # database.py, security.py (JWT/bcrypt), dependencies.py (RBAC)
│       ├── models/             # sql_models.py (SQLAlchemy ORM), schemas.py (Pydantic models)
│       ├── routers/            # auth, books, loans, fines, reviews, admin, nlp
│       └── nlp/                # preprocessor.py, search_engine.py, sentiment.py, recommender.py
├── frontend/                   # Modern React (Vite) + Tailwind CSS application
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── components/Navbar.jsx
│       ├── context/AuthContext.jsx
│       └── pages/              # CatalogPage, BookDetailPage, MyLoansPage, RecommendationsPage,
│                               # LibrarianPage, AdminDashboardPage, AuthPage
└── docs/
    ├── er_diagram.md           # Mermaid ER diagram & hybrid architecture diagram
    ├── nosql_vs_sql_tradeoffs.md # Academic comparison of SQL vs. NoSQL integration
    ├── demonstration_guide.md  # Step-by-step 7-minute presentation walkthrough for 2-3 students
    ├── dbms_concepts_mapping.md # Comprehensive syllabus mapping (normalization, transactions, etc.)
    └── viva_qa_notes.md        # Top 25+ viva voce questions and answers for professors/examiners
```

---

## 🚀 Quick Start Guide

### 0. Create `.env` Configuration (Required)
`backend/app/config.py` requires `MYSQL_PASSWORD`, `MONGODB_URI`, and `JWT_SECRET_KEY` from `.env` at startup:
```bash
cp .env.example .env
```
*(Edit `.env` if your local MySQL/MongoDB credentials differ from the Docker defaults.)*

### 1. Start MySQL & MongoDB with Docker
```bash
docker compose up -d
```
* MySQL 8.0 auto-initializes on port `3306` with `schema.sql`, `seed_data.sql`, `triggers.sql`, `procedures.sql`, and `views.sql`.
* MongoDB 7.0 auto-initializes on port `27017` with `mongo_setup.js`.

### 2. Start the FastAPI Backend
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
* **Interactive API Documentation (Swagger UI)**: [http://localhost:8000/docs](http://localhost:8000/docs)
* **ReDoc**: [http://localhost:8000/redoc](http://localhost:8000/redoc)

### 3. Start the React Frontend
```bash
cd frontend
npm install
npm run dev
```
* **Frontend UI**: [http://localhost:5173](http://localhost:5173)

---

## 🧪 Running Automated Tests (`pytest`)

Before running the integration tests, make sure MySQL and MongoDB are running and seeded (you can reset the demo data anytime with `./database/reset_demo.sh`):

```bash
./database/reset_demo.sh
cd backend
./venv/bin/pytest -v tests/test_api.py
```

The test suite covers:
- **Auth**: registration, JWT login for all roles (`admin`, `librarian`, `member`), invalid credentials (`401`), and `/api/auth/me`.
- **Books**: catalog listing, category filters, book detail with MongoDB metadata, CRUD (`POST`/`PUT`/`DELETE`), and RBAC (`403` for regular members).
- **Loans**: `issue_book` stored procedure, **3-loan limit enforcement**, **unpaid-fine block**, `return_book`, and `overdue_books_view`.
- **Fines**: viewing pending fines and paying a fine (`POST /api/fines/{id}/pay`).
- **Reviews**: hybrid MySQL + MongoDB dual-write with VADER sentiment scoring.
- **NLP**: TF-IDF natural language search (`/api/search`), `search_logs` telemetry, and personalized recommendations (`/api/recommend/{member_id}`).

---

## 🔑 Pre-Seeded Presentation Accounts

All seeded accounts use password: `password123`

| Role | Name | Email | Permissions / Features |
| :--- | :--- | :--- | :--- |
| **Admin** | System Administrator | `admin@library.edu` | Full system access, delete books, view admin analytics & views |
| **Librarian** | Sarah Librarian | `sarah.librarian@library.edu` | Issue/Return console, manage catalog, view overdue view |
| **Member** | Aarav Sharma | `aarav.sharma@student.edu` | Search, borrow, submit reviews, pay fines, recommendations |

*(Tip: In the frontend, use the **`Demo Roles ▾`** dropdown in the top-right navbar to instantly switch between these accounts during presentations!)*

---

## 📚 Academic Documentation & Presentation Assets
- **[Demonstration Guide](docs/demonstration_guide.md)**: 7-minute chronological script for 2-3 students.
- **[DBMS Concepts Mapping](docs/dbms_concepts_mapping.md)**: Maps normalization, joins, triggers, procedures, views, and transactions to exact source lines.
- **[Viva Voce Q&A Notes](docs/viva_qa_notes.md)**: 25+ detailed questions examiners ask.
- **[ER Diagram & Hybrid Flow](docs/er_diagram.md)**: Mermaid visual models.
