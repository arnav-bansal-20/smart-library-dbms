# DBMS Concepts Demonstrated — Academic Curriculum Mapping

This document provides an explicit academic mapping of every core database management system (DBMS) syllabus concept to the exact files, tables, and scripts implemented in this project.

---

## 1. Relational Schema Normalization (3NF)

| Normal Form | Formal Definition | Project Implementation | File Reference |
| :--- | :--- | :--- | :--- |
| **1NF (First Normal Form)** | Every column must contain only atomic (indivisible) scalar values; no repeating groups or array columns. | Multi-author textbooks have their repeating author lists extracted into the junction table `BOOK_AUTHOR`. Single phone numbers and names per row. | [database/schema.sql](../database/schema.sql#L25-L105) |
| **2NF (Second Normal Form)** | Must be in 1NF and have NO partial dependencies (every non-prime attribute must depend on the whole composite primary key). | In `BOOK_AUTHOR (book_id, author_id)`, `author_order` depends on both `book_id` and `author_id`. Neither `title` nor `author_name` is stored in this junction table. | [database/schema.sql](../database/schema.sql#L60-L75) |
| **3NF (Third Normal Form)** | Must be in 2NF and have NO transitive dependencies ($X \rightarrow Y$ and $Y \rightarrow Z$). | Category details (`category_name`, `description`) are isolated in `CATEGORY` and referenced by `category_id` in `BOOK`. Fines are isolated in `FINE_PAYMENT` rather than in `LOAN`. | [database/schema.sql](../database/schema.sql#L30-L140) |

---

## 2. Integrity Constraints & Cardinalities

| Constraint Type | Mechanism | Implementation | File Reference |
| :--- | :--- | :--- | :--- |
| **Primary Keys (PK)** | Uniquely identifies each tuple in the relation. | `category_id`, `author_id`, `book_id`, `member_id`, `loan_id`, `payment_id`, `review_id`. | [database/schema.sql](../database/schema.sql) |
| **Composite Primary Key** | PK formed by multiple columns. | `BOOK_AUTHOR(book_id, author_id)`. | [database/schema.sql](../database/schema.sql#L65) |
| **Foreign Keys & Referential Actions** | Enforces referential integrity between child and parent tables. | `ON DELETE RESTRICT` on categories/authors/books; `ON DELETE CASCADE` on `BOOK_AUTHOR`, `FINE_PAYMENT`, `REVIEW`. | [database/schema.sql](../database/schema.sql#L50-L140) |
| **Unique Constraints (UK)** | Guarantees column value uniqueness across the table. | `BOOK.isbn`, `MEMBER.email`, `CATEGORY.category_name`, `FINE_PAYMENT.loan_id` (enforces 1:1), `REVIEW(member_id, book_id)`. | [database/schema.sql](../database/schema.sql) |
| **Domain / CHECK Constraints** | Restricts allowable attribute domains. | `rating BETWEEN 1 AND 5`, `role IN ('admin','librarian','member')`, `available_copies <= total_copies`, `amount >= 0.00`. | [database/schema.sql](../database/schema.sql) |

---

## 3. Advanced Relational Database Features

### A. Database Triggers (Automated Event-Condition-Action)
* **File**: [database/triggers.sql](../database/triggers.sql)
1. **`trg_after_loan_insert_decrement_copies`** (`AFTER INSERT ON LOAN`):
   - Automatically decrements `BOOK.available_copies` when status is `'issued'`.
2. **`trg_after_loan_update_increment_copies`** (`AFTER UPDATE ON LOAN`):
   - Automatically increments `BOOK.available_copies` when status transitions to `'returned'`.
3. **`trg_after_loan_update_calculate_fine`** (`AFTER UPDATE ON LOAN`):
   - Computes overdue penalty ($\text{days\_overdue} \times \text{Rs. } 2.00$) when a book is returned past `due_date`, inserting/updating `FINE_PAYMENT`.

### B. Stored Procedures & ACID Transactions
* **File**: [database/procedures.sql](../database/procedures.sql)
1. **`issue_book(member_id, book_id, OUT status, OUT msg)`**:
   - Encapsulates multi-table operations inside `START TRANSACTION ... COMMIT / ROLLBACK`.
   - Uses row-level lock `FOR UPDATE` on `BOOK` to prevent dirty reads or negative inventory under concurrent access.
   - Enforces 3 validation predicates before committing:
     - Member active loan count $< 3$.
     - Member has zero unpaid fines (`paid_status = 'pending'`).
     - Book `available_copies > 0`.
2. **`return_book(loan_id, OUT status, OUT msg)`**:
   - Atomically updates loan status, invoking reactive triggers for inventory restoration, fine calculation, and waitlist allocation.
3. **`expire_book_reservations(book_id)`** & **`RESERVATION` FIFO Queue**:
   - Deterministic FCFS ordering (`ORDER BY reserved_at ASC, reservation_id ASC FOR UPDATE`) with 48-hour hold expiration, automatic copy allocation on `return_book`, and MongoDB `audit_logs` / `notification_logs` integration.

### C. Database Views (Virtual Relations)
* **File**: [database/views.sql](../database/views.sql)
1. **`overdue_books_view`**: Dynamic view filtering active loans where `due_date < CURDATE()`, computing current late days and fine.
2. **`member_loan_summary_view`**: Aggregation view summarizing member loan volume, active borrows, overdue items, and accumulated fines using `CASE WHEN` conditional aggregates.
3. **`popular_books_view`**: Aggregates loan frequency, average review score, and live stock status.

### D. Showcase Complex SQL Queries
* **File**: [database/sample_queries.sql](../database/sample_queries.sql)
1. **Multi-Table JOIN & String Aggregation**: 4-table join (`BOOK`, `CATEGORY`, `BOOK_AUTHOR`, `AUTHOR`) with `GROUP_CONCAT()`.
2. **Anti-Join / Set Difference**: Correlated subquery with `NOT EXISTS` finding unborrowed titles.
3. **GROUP BY with HAVING**: Groups by member and filters with `HAVING COUNT(loan_id) >= 2`.
4. **Window Function / CTE**: `WITH CategoryBookBorrowStats AS (...)` with `DENSE_RANK() OVER (PARTITION BY category_id ORDER BY borrow_count DESC)`.
5. **Financial & Inventory Audit**: Computes fine collection and recovery rates using `COALESCE` and `NULLIF`.

---

## 4. Hybrid SQL (MySQL) + NoSQL (MongoDB) Integration

| Dimension | MySQL 8.0 (Relational Core) | MongoDB 7.0 (Document Layer) |
| :--- | :--- | :--- |
| **Primary Responsibility** | Structured data, strict schema, ACID loans & fine ledger | Unstructured descriptions, array attributes, high-velocity search logs |
| **Cross-DB Linkage** | Primary keys (`book_id`, `member_id`) | Document `_id` or logical reference fields (`book_id`, `member_id`) |
| **Indexing** | B+ Tree Indexes on PKs, FKs, and search columns | Full-Text Inverted Index (`$text`), Multikey indexes on tags/keywords |
| **Querying** | Declarative SQL, Relational Algebra, Stored Procedures | JSON/BSON queries, Aggregation Pipelines (`$unwind`, `$group`, `$sort`) |
| **File Location** | [database/schema.sql](../database/schema.sql) | [database/mongo_setup.js](../database/mongo_setup.js) |

---

## 5. NLP Algorithms & Information Retrieval

| NLP Technique | Implementation Library | Operational Purpose | File Reference |
| :--- | :--- | :--- | :--- |
| **Text Normalization** | Regular Expressions + Rule-Based Suffix Stemmer | Converts queries to lowercase, strips punctuation and inflections | [backend/app/nlp/preprocessor.py](../backend/app/nlp/preprocessor.py) |
| **TF-IDF Vectorization** | `scikit-learn` `TfidfVectorizer` | Vectorizes book synopsis, tags, and search query into Term Frequency-Inverse Document Frequency weight vectors | [backend/app/nlp/search_engine.py](../backend/app/nlp/search_engine.py) |
| **Cosine Similarity** | `scikit-learn` `cosine_similarity` | Calculates cosine angular distance between query vector and book vectors to rank relevance ($0.0$ to $1.0$) | [backend/app/nlp/search_engine.py](../backend/app/nlp/search_engine.py) |
| **VADER Sentiment Analysis** | `NLTK VADER` | Evaluates sentiment polarity of reader reviews, outputting compound valence score and classification | [backend/app/nlp/sentiment.py](../backend/app/nlp/sentiment.py) |
| **Content-Based Filtering** | TF-IDF Mean Profile Vector | Synthesizes borrower's historical interest vector to recommend unread titles | [backend/app/nlp/recommender.py](../backend/app/nlp/recommender.py) |
