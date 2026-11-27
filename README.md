# Smart Library Management System

A full-stack library management platform built on a **polyglot persistence architecture** combining **MySQL 8.0** (normalized 3NF transactional core with stored procedures, triggers, and row-level locking) and **MongoDB 7.0** (document store for unstructured metadata, review text, notifications, and audit telemetry), served via a **FastAPI** backend and **React (Vite + Tailwind CSS)** frontend.

---

## Architecture Overview

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Relational Core** | MySQL 8.0 (InnoDB, 3NF) | Catalog, members, ACID circulation (`LOAN`), fine ledger (`FINE_PAYMENT`), ratings (`REVIEW`), FCFS waitlist (`RESERVATION`) |
| **Document & Telemetry Layer** | MongoDB 7.0 | Book synopses/tags (`book_metadata`), review text & VADER sentiment (`reviews_text`), query analytics (`search_logs`), audit trail (`audit_logs`), hold alerts (`notification_logs`), JWT blocklist (`revoked_tokens`) |
| **Backend API** | Python 3.11+, FastAPI, SQLAlchemy, PyMongo | REST API, RBAC, JWT auth with revocation, rate limiting, transactional reservation orchestration |
| **NLP Engine** | Scikit-learn, NLTK (VADER) | TF-IDF + cosine similarity semantic search, review sentiment polarity scoring, content-based recommendations |
| **Frontend** | React 18, Vite, Tailwind CSS v4, Chart.js | Role-isolated portals for Members, Librarians, and Admins |

---

## Key Engineering Features

### 1. Transactional Circulation & Smart Waitlist (`MySQL 8.0`)
- **3NF Relational Schema (9 Tables):** `CATEGORY`, `AUTHOR`, `BOOK`, `BOOK_AUTHOR`, `MEMBER`, `LOAN`, `FINE_PAYMENT`, `REVIEW`, and `RESERVATION`.
- **ACID Stored Procedures:** `issue_book` and `return_book` enforce max-loan limits (`3` active loans/member), unpaid-fine blocks, and atomic inventory updates.
- **Row-Level Concurrency Control:** `RESERVATION` allocation and `issue_book` acquire `SELECT ... FOR UPDATE` locks to prevent double-allocation and inventory drift under concurrent requests.
- **FCFS Waitlist & 48-Hour Hold Expiry:**
  - Deterministic FIFO ordering on `(reserved_at, reservation_id)` with `uq_active_member_book` preventing duplicate active holds.
  - Returning a copy automatically allocates it (`status = 'ready'`) to the first eligible waiting member and logs a notification in MongoDB `notification_logs`.
  - `expire_book_reservations` (invoked lazily inside transactions—no fragile in-memory timers) expires uncollected 48-hour holds and cascades allocation to the next eligible member or restores `available_copies`.
- **Triggers & Views:** Automatic stock/fine triggers on `LOAN` and reporting views (`overdue_books_view`, `popular_books_view`, `member_loan_summary_view`).

### 2. Hybrid Search & NLP (`Scikit-learn` + `NLTK`)
- **Semantic Book Search:** TF-IDF vectorization over book titles, authors, categories, and MongoDB synopses/tags with cosine similarity ranking.
- **Sentiment Analysis:** NLTK VADER scores member reviews on write and stores compound polarity in MongoDB `reviews_text`.
- **Recommendations:** Content-based recommendations computed from each member's borrowing history.

### 3. Security & Access Control
- **JWT + Bcrypt + Revocation:** Stateless JWTs with logout revocation backed by MongoDB `revoked_tokens` (TTL-indexed).
- **Role-Based Access Control (RBAC):** Strict endpoint isolation for `member`, `librarian`, and `admin`.
- **Brute-Force Protection:** Login rate limiting after repeated failed attempts.

---

## Repository Structure

```text
.
├── .env.example                        # Environment template (MySQL, MongoDB, JWT, business rules)
├── docker-compose.yml                  # MySQL 8.0 & MongoDB 7.0 services with auto-init mounts
├── database/
│   ├── schema.sql                      # 3NF DDL (9 tables, constraints, indexes)
│   ├── seed_data.sql                   # Demo dataset (38 books, 18 authors, 16 members, 32 loans, 12 reservations)
│   ├── triggers.sql                    # Stock & overdue fine triggers
│   ├── procedures.sql                  # expire_book_reservations, issue_book, return_book
│   ├── views.sql                       # overdue_books_view, popular_books_view, member_loan_summary_view
│   ├── mongo_setup.js                  # MongoDB collections, text/TTL indexes, and seed documents
│   ├── migrations/                     # Additive migrations & rollback scripts (001_add_reservations.sql)
│   ├── sample_queries.sql              # Analytical SQL showcase queries
│   ├── test_phase2.sql                 # SQL-level trigger/procedure verification script
│   └── reset_demo.sh                   # Idempotent MySQL + MongoDB demo reset script
├── backend/
│   ├── requirements.txt                # FastAPI, SQLAlchemy, PyMongo, scikit-learn, NLTK, pytest
│   ├── pytest.ini
│   ├── app/
│   │   ├── main.py                     # FastAPI app, CORS, router registration, health checks
│   │   ├── config.py                   # Pydantic settings loaded from .env
│   │   ├── core/                       # database.py, security.py, dependencies.py, audit.py
│   │   ├── models/                     # sql_models.py (ORM), schemas.py (Pydantic DTOs)
│   │   ├── services/                   # reservation_service.py (ACID queue/expiry/allocation logic)
│   │   ├── routers/                    # auth, books, loans, fines, reservations, reviews, admin, nlp
│   │   └── nlp/                        # preprocessor.py, search_engine.py, sentiment.py, recommender.py
│   └── tests/
│       ├── test_api.py                 # Auth, RBAC, catalog, loans, fines, reviews, NLP tests
│       └── test_reservations.py        # FIFO ordering, eligibility, expiry cascade, concurrency tests
├── frontend/
│   ├── package.json
│   ├── vite.config.js                  # Vite + Tailwind v4 + /api proxy to FastAPI
│   └── src/
│       ├── api/client.js               # Typed fetch wrapper with JWT handling
│       ├── components/Navbar.jsx
│       ├── context/AuthContext.jsx
│       └── pages/                      # AuthPage, CatalogPage, BookDetailPage, MemberDashboardPage,
│                                       # MyLoansPage, RecommendationsPage, LibrarianPage, AdminDashboardPage
└── docs/
    ├── er_diagram.md                   # Mermaid ER & hybrid architecture diagrams
    ├── nosql_vs_sql_tradeoffs.md       # Relational vs. document storage rationale
    ├── dbms_concepts_mapping.md        # Syllabus-to-source mapping
    ├── demonstration_guide.md          # End-to-end demo script
    └── viva_qa_notes.md                # Architecture & DBMS Q&A reference
```

---

## Local Setup

### Prerequisites
- Docker & Docker Compose (or local MySQL 8.0 + MongoDB 7.0)
- Python 3.11+
- Node.js 18+

### 1. Configure Environment Variables
`backend/app/config.py` requires `MYSQL_PASSWORD`, `MONGODB_URI`, and `JWT_SECRET_KEY` from `.env`:
```bash
cp .env.example .env
```
Update `.env` if your local MySQL or MongoDB credentials differ from the Docker defaults.

### 2. Start Databases
```bash
docker compose up -d
```
- **MySQL 8.0** (`127.0.0.1:3306`): Initializes `schema.sql`, `seed_data.sql`, `triggers.sql`, `procedures.sql`, and `views.sql`.
- **MongoDB 7.0** (`127.0.0.1:27017`): Initializes collections, indexes, and seed documents via `mongo_setup.js`.

### 3. Start the Backend API
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- API Docs (Swagger UI): http://127.0.0.1:8000/docs
- ReDoc: http://127.0.0.1:8000/redoc
- Health Check: http://127.0.0.1:8000/health

### 4. Start the Frontend
```bash
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```
- Web App: http://127.0.0.1:5173

---

## Testing

Reset the databases to a deterministic state and run the full `pytest` integration suite (`20` tests):
```bash
./database/reset_demo.sh
cd backend
./venv/bin/pytest -v tests/test_reservations.py tests/test_api.py
```

The suite verifies:
- **Authentication & Security:** registration, JWT login, `/api/auth/me`, token revocation on logout, login rate limiting, and RBAC (`403` enforcement).
- **Catalog & Circulation:** book CRUD, `issue_book` 3-loan limit and unpaid-fine guard, `return_book` fine accrual, and `overdue_books_view`.
- **Reservations & Concurrency:** duplicate active hold prevention, deterministic FIFO tie-breaking, ineligible-member skipping, 48-hour expiry cascade, hold-bypass prevention, and concurrent issue/reservation safety.
- **Hybrid & NLP:** dual-write reviews with VADER sentiment, TF-IDF semantic search + `search_logs`, and member recommendations.

---

## Demo Accounts

All pre-seeded accounts use password `password123`:

| Role | Name | Email | Scope |
| :--- | :--- | :--- | :--- |
| **Admin** | System Administrator | `admin@library.edu` | System analytics, staff provisioning, audit logs, full catalog control |
| **Librarian** | Sarah Librarian | `sarah.librarian@library.edu` | Issue/return circulation, reservation fulfillment, catalog management |
| **Member** | Aarav Sharma | `aarav.sharma@student.edu` | Semantic search, borrowing, reservations, reviews, fines, recommendations |

---

## Documentation

- [ER Diagram & Hybrid Architecture](docs/er_diagram.md)
- [SQL vs. NoSQL Trade-offs](docs/nosql_vs_sql_tradeoffs.md)
- [DBMS Concepts Mapping](docs/dbms_concepts_mapping.md)
- [Demonstration Guide](docs/demonstration_guide.md)
- [Viva Q&A Notes](docs/viva_qa_notes.md)
