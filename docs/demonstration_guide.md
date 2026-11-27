# Examiner Demonstration Guide: Smart Library Management System

This step-by-step walkthrough is designed for **2 to 3 students** presenting this project during a College DBMS Lab Evaluation or Viva Voce. Total recommended demo time: **6 to 8 minutes**.

---

## 👥 Suggested Student Roles & Distribution

| Student | Assigned Domain | Key Topics to Explain to Examiner |
| :--- | :--- | :--- |
| **Student 1** | **Database Architecture & 3NF Schema** | Chen ER Diagram, 8 Tables, 1NF/2NF/3NF Normalization, MySQL + MongoDB Hybrid Integration Tradeoffs |
| **Student 2** | **Advanced SQL Features & Transactions** | ACID Stored Procedures (`issue_book`, `return_book`), Inventory & Fine Triggers, Database Views (`overdue_books_view`), Showcase Queries |
| **Student 3** | **NLP Subsystem & Analytics Dashboard** | TF-IDF Cosine Similarity Search, NLTK VADER Review Sentiment, Content-Based Recommender, MongoDB Aggregation Pipelines |

---

## ⏱️ Step-by-Step 7-Minute Demo Script

### 🕒 Minute 0:00 – 1:30 | Introduction & Architecture (Student 1)
1. **Show the ER Diagram**:
   - Open [docs/er_diagram.md](er_diagram.md) or display the uploaded Chen ER Diagram.
   - **Say to Examiner**: 
     > *"Our relational schema in MySQL 8 is fully normalized to 3NF across 8 tables: `CATEGORY`, `AUTHOR`, `BOOK`, `BOOK_AUTHOR` (M:N junction), `MEMBER`, `LOAN`, `FINE_PAYMENT`, and `REVIEW`. Every table enforces atomic attributes (1NF), zero partial dependencies (2NF), and zero transitive dependencies (3NF)."*
2. **Explain Why We Integrated MongoDB (NoSQL)**:
   - Open [docs/nosql_vs_sql_tradeoffs.md](nosql_vs_sql_tradeoffs.md).
   - **Say to Examiner**:
     > *"We intentionally separated structured transactional data from unstructured NLP data. MySQL guarantees ACID transactions for loans and money ledgers, while MongoDB provides schema flexibility for variable tag arrays in `book_metadata`, high-velocity append-only `search_logs`, and full-text sentiment commentary in `reviews_text` without bloating SQL buffer pools."*

---

### 🕒 Minute 1:30 – 3:30 | NLP Search, Sentiment & Recommendations (Student 3)
1. **Live Conversational NLP Search**:
   - Navigate to the **Book Catalog** in the browser ([http://localhost:5173](http://localhost:5173)).
   - In the search bar, type:
     ```text
     beginner books on machine learning
     ```
   - Click **Search**. Show the examiner that books like *Hands-On Machine Learning*, *Machine Learning Yearning*, and *AI: A Modern Approach* appear at the top with a green badge:
     `Relevance 89%` or `Relevance 78%`.
   - **Explain**:
     > *"Notice that we didn't do a rigid SQL `LIKE '%...'` match. The backend uses Scikit-learn's `TfidfVectorizer` with unigrams/bigrams and computes cosine similarity against MongoDB corpus documents. Every search is logged to `search_logs`."*
2. **Sentiment Analysis on Reviews**:
   - Click on *Designing Data-Intensive Applications*.
   - Point to the reader reviews section:
     - Highlight the **VADER Sentiment Badge**: `VADER: positive (+0.92)` in green or `neutral` in slate.
   - In the "Write a Review" box, demonstrate live sentiment analysis:
     - Rating: 5 Stars.
     - Text: *"This book is an absolute masterpiece, brilliantly explaining consensus algorithms and storage internals!"*
     - Click **Post Review**. Show that the new review immediately gets classified as `positive` with a high positive polarity score.
3. **Personalized Recommendations**:
   - Click on the **Recommendations** tab in the top navbar.
   - Show how the system recommends unborrowed books based on the cosine distance of the member's borrowing history.

---

### 🕒 Minute 3:30 – 5:30 | Advanced SQL: Stored Procedures & Triggers (Student 2)
1. **Show Stored Procedure Validation (ACID)**:
   - Click on the **Librarian Console** tab (or switch to `Sarah (Librarian)` from `Demo Roles ▾`).
   - Try to issue a book to **Member 8** (Kabir Mehta), who has an unpaid fine of Rs. 14.
     - Enter Member ID: `8`, Book ID: `3`.
     - Click **Issue Book to Member**.
     - Show the error returned by the procedure:
       > `"Issue failed: Member has outstanding unpaid fines. Fines must be cleared first."`
   - **Explain**:
     > *"This demonstrates transactional integrity. Stored procedure `issue_book()` validates membership, checks the 3-loan limit, verifies that all fines are cleared, and locks the book row with `FOR UPDATE` before inserting into `LOAN`."*
2. **Trigger Demonstration (Auto Inventory & Late Fine Calculation)**:
   - In the **Overdue Books View** table on the Librarian Console, find an overdue loan (e.g. Loan #6 for Aarav Sharma).
   - Show the examiner:
     - Current days overdue: e.g. `+38 days`.
     - Estimated fine: `Rs. 76.00`.
   - Click **Return Book**.
   - Show the success alert:
     > `"Book returned successfully. Return was 38 days overdue. Late fine of Rs. 76.00 generated."`
   - **Explain**:
     > *"Two triggers fired automatically: `trg_after_loan_update_increment_copies` incremented the available copies back into inventory, and `trg_after_loan_update_calculate_fine` computed days overdue times Rs. 2.00 and inserted a pending fine record into `FINE_PAYMENT`."*

---

### 🕒 Minute 5:30 – 7:00 | Admin Dashboard & DBMS Views (Student 1 & 2)
1. **Live Analytics & Views**:
   - Switch to **Admin Dashboard** in the navbar.
   - Point to the **Most Borrowed Titles** table:
     - **Explain**:
       > *"This table is directly powered by the MySQL view `popular_books_view`, which combines multi-table LEFT JOINs, `COUNT(DISTINCT loan_id)`, and `ROUND(AVG(rating), 2)`."*
   - Point to the **Trending NLP Searches** cloud:
     - **Explain**:
       > *"This aggregation pipeline runs on MongoDB `search_logs`, unwinding keyword arrays to compute real-time search trends."*
   - Point to the **Member Activity Profile**:
     - **Explain**:
       > *"This queries `member_loan_summary_view`, displaying loan counts, active loans, overdue counts, and outstanding fine totals per member using SQL `CASE WHEN` conditional aggregates."*

---

## 💡 Quick Tips for High Marks
- Keep the MySQL and MongoDB Docker containers running.
- Use the **`Demo Roles ▾`** dropdown in the top-right navbar to switch between Student, Librarian, and Admin in 1 click instead of re-typing passwords.
- If the examiner asks to see the raw SQL, open [database/triggers.sql](../database/triggers.sql) and [database/procedures.sql](../database/procedures.sql) directly.
