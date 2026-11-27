# Smart Library Management System — Database Architecture & ER Diagram

This document captures the database architecture, Entity-Relationship (ER) model, relational schema (normalized to 3NF), and the hybrid MongoDB document schema.

---

## 1. Relational ER Diagram (Chen / Crow's Foot Equivalent)

```mermaid
erDiagram
    CATEGORY ||--o{ BOOK : "classifies (1:N)"
    BOOK ||--|{ BOOK_AUTHOR : "written by (1:N)"
    AUTHOR ||--|{ BOOK_AUTHOR : "writes (1:N)"
    BOOK ||--o{ LOAN : "issued in (1:N)"
    MEMBER ||--o{ LOAN : "borrows (1:N)"
    LOAN ||--o| FINE_PAYMENT : "incurs (1:0..1)"
    MEMBER ||--o{ REVIEW : "posts (1:N)"
    BOOK ||--o{ REVIEW : "receives (1:N)"
    MEMBER ||--o{ RESERVATION : "reserves (1:N)"
    BOOK ||--o{ RESERVATION : "waitlisted in (1:N)"

    CATEGORY {
        int category_id PK
        varchar category_name UK
        varchar description
    }

    AUTHOR {
        int author_id PK
        varchar author_name
        varchar nationality
    }

    BOOK {
        int book_id PK
        varchar title
        varchar isbn UK
        varchar publisher
        int category_id FK
        int total_copies
        int available_copies
    }

    BOOK_AUTHOR {
        int book_id PK,FK
        int author_id PK,FK
        int author_order
    }

    MEMBER {
        int member_id PK
        varchar name
        varchar email UK
        varchar phone_number
        varchar password_hash
        varchar role "admin, librarian, member"
        date join_date
    }

    LOAN {
        int loan_id PK
        int member_id FK
        int book_id FK
        date issue_date
        date due_date
        date return_date
        varchar status "issued, returned, overdue"
    }

    FINE_PAYMENT {
        int payment_id PK
        int loan_id FK,UK
        decimal amount
        varchar paid_status "pending, paid, waived"
        date payment_date
    }

    REVIEW {
        int review_id PK
        int member_id FK
        int book_id FK
        int rating "1 to 5"
        date review_date
    }

    RESERVATION {
        int reservation_id PK
        int member_id FK
        int book_id FK
        varchar status "waiting, ready, fulfilled, cancelled, expired"
        datetime reserved_at
        datetime ready_at
        datetime expires_at
    }
```

---

## 2. Hybrid Architecture: SQL + NoSQL Integration

```mermaid
flowchart TD
    subgraph MySQL["MySQL 8.0 (Structured / ACID Transactional Core)"]
        M[MEMBER]
        B[BOOK]
        C[CATEGORY]
        A[AUTHOR]
        BA[BOOK_AUTHOR]
        L[LOAN]
        F[FINE_PAYMENT]
        R[REVIEW]
        RES[RESERVATION]
    end

    subgraph MongoDB["MongoDB (Flexible / NLP, Telemetry & Audit Data)"]
        RT["reviews_text<br/>(Full text review, VADER sentiment score & label)"]
        SL["search_logs<br/>(Query string, extracted keywords, returned book IDs)"]
        BM["book_metadata<br/>(Tags, extended descriptions, TF-IDF corpus text)"]
        UP["user_preferences<br/>(Favorite categories, reading history, clickstream)"]
        AL["audit_logs<br/>(Security & admin action trail)"]
        NL["notification_logs<br/>(Reservation ready/expired alerts)"]
        JT["revoked_tokens<br/>(Logged-out JWT jti blacklist)"]
    end

    B -.->|book_id logical link| BM
    B -.->|book_id logical link| RT
    M -.->|member_id logical link| RT
    M -.->|member_id logical link| SL
    M -.->|member_id logical link| UP
```

---

## 3. Relational Schema Normalization (3NF)

1. **First Normal Form (1NF)**:
   - All attribute values are atomic (e.g., individual author names, single phone numbers).
   - No repeating groups: multiple authors per book are extracted into the `BOOK_AUTHOR` junction table.

2. **Second Normal Form (2NF)**:
   - Meets 1NF.
   - All non-key attributes are fully functionally dependent on the entire primary key. In the composite table `BOOK_AUTHOR (book_id, author_id)`, `author_order` depends on both `book_id` and `author_id`.

3. **Third Normal Form (3NF)**:
   - Meets 2NF.
   - Contains **no transitive dependencies** ($X \rightarrow Y$ where $Y \rightarrow Z$).
   - Author biographical details (`nationality`) and Category descriptions are stored in `AUTHOR` and `CATEGORY`, not directly in `BOOK`.
   - Fine payments are isolated from `LOAN`, as not every loan incurs a fine (0..1 relationship).

---

## 4. Key Constraints & Data Integrity

- **Primary Keys**: Enforced on all tables.
- **Foreign Keys**: Enforced with `ON UPDATE CASCADE` and appropriate `ON DELETE RESTRICT/CASCADE` rules.
- **Unique Constraints**:
  - `MEMBER(email)`
  - `BOOK(isbn)`
  - `CATEGORY(category_name)`
  - `FINE_PAYMENT(loan_id)` (ensures 1:1 relationship with loan)
  - `REVIEW(member_id, book_id)` (prevents multiple reviews on same book by same member)
- **Check Constraints**:
  - `BOOK.available_copies >= 0 AND available_copies <= total_copies`
  - `REVIEW.rating BETWEEN 1 AND 5`
  - `MEMBER.role IN ('admin', 'librarian', 'member')`
  - `LOAN.status IN ('issued', 'returned', 'overdue')`
  - `FINE_PAYMENT.amount >= 0.00`
