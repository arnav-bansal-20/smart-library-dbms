# DBMS Architectural Tradeoffs: SQL vs. NoSQL Integration

A core requirement of this project is the deliberate architectural pairing of **MySQL (Relational SQL)** and **MongoDB (Document NoSQL)**, leveraging the specific strengths of both paradigms.

---

## 1. Summary of Architectural Separation

```
+-------------------------------------------------------------+
|                 APPLICATION (FastAPI Backend)               |
+------------------------------+------------------------------+
                               |
        +----------------------+----------------------+
        |                                             |
        v                                             v
+-------------------------------+             +-------------------------------+
|       MySQL 8.0 (ACID)        |             |        MongoDB (NoSQL)        |
+-------------------------------+             +-------------------------------+
| - Core entity records         |             | - Full text reviews & NLP     |
| - Relational foreign keys     |             | - High-throughput search logs |
| - Strict loan transactions    |             | - Semi-structured metadata    |
| - Monetary fines (ledger)     |             | - Dynamic user preference arrays
+-------------------------------+             +-------------------------------+
```

---

## 2. Why Each Collection Belongs in NoSQL (MongoDB)

### 1. `book_metadata`
* **Contents**: Extended descriptions, variable-length tag arrays, keyword lists, TF-IDF ready corpus text, and dynamic sentiment aggregates.
* **Why NoSQL?**
  * **Array attributes**: Tags and keywords are inherently multi-valued. In SQL (3NF), storing dynamic lists of tags requires a separate `Tag` table and a `Book_Tag` junction table, requiring expensive multi-table JOINs every time a book is retrieved or searched.
  * **Schema Flexibility**: Different genres or publishers supply different metadata attributes (e.g., edition notes, table of contents, reading level). MongoDB documents accommodate heterogeneous attributes without altering table schemas (`ALTER TABLE`).
  * **Full-Text Inverted Indexing**: MongoDB natively supports weighted multi-field `$text` indexes, allowing high-performance token matching across title, tags, description, and keywords.

### 2. `reviews_text`
* **Contents**: Member review comments, NLP VADER sentiment scores (`compound` float between -1.0 and 1.0), and categorical sentiment labels (`positive`, `neutral`, `negative`).
* **Why NoSQL?**
  * **Relational Lightness**: In MySQL, `REVIEW` only stores atomic relational metadata (`review_id`, `member_id`, `book_id`, `rating`, `review_date`) to enforce uniqueness (`member_id, book_id`) and integer ratings for simple SQL averages.
  * **Unstructured / NLP Data**: Full-text commentary is unstructured and variable in size (from 10 characters to thousands). MongoDB stores large strings without allocating fixed-length column storage or bloating relational buffer pools.
  * **Fast Analytical Ingestion**: User feedback and sentiment analysis results can be written asynchronously without blocking or contending on relational locks.

### 3. `search_logs`
* **Contents**: Query string, extracted NLP token list, returned book ID arrays, and search timestamp.
* **Why NoSQL?**
  * **Append-Only Write Throughput**: In a high-traffic library or bookstore, thousands of searches happen every hour. Logging every single search to a relational table creates write contention, WAL bottlenecks, and index fragmentation.
  * **No Relational Constraints Needed**: Search telemetry does not require foreign key cascades or ACID rollbacks. MongoDB handles high-velocity inserts with minimal overhead.
  * **Array of Results**: Storing `results_returned: [10, 7, 5, 8]` directly inside the document enables instantaneous aggregation pipelines (e.g., computing "Trending Searches" and click-through analysis) without multiple joins.

### 4. `user_preferences`
* **Contents**: Favorite category list, recently viewed book ID queue, reading history, and last interaction timestamp.
* **Why NoSQL?**
  * **Hierarchical / Nested State**: User preferences are document-oriented and accessed as a single cohesive profile. Fetching a user's full profile in MongoDB is a single `findOne({ _id: member_id })` operation with zero joins.
  * **Atomic Array Updates**: MongoDB provides powerful array manipulation operators (`$addToSet`, `$push`, `$slice`) that allow updating recent views or reading history in a single atomic database operation:
    ```javascript
    db.user_preferences.updateOne(
      { _id: memberId },
      { 
        $push: { recently_viewed: { $each: [newBookId], $slice: -10 } },
        $set: { last_updated: new Date() }
      }
    );
    ```

### 5. `audit_logs`, `notification_logs`, and `revoked_tokens`
* **Contents**: Security & administrative audit events (`CREATE_BOOK`, `DELETE_BOOK`, `ISSUE_BOOK`, `PAY_FINE`, `LOGIN_FAILED`), reservation availability alerts (`reservation_ready`, `reservation_expired`), and logged-out JWT `jti` revocations.
* **Why NoSQL?**
  * **Append-Only Audit & Notification Stream**: Audit trails and member alerts are write-heavy, schema-flexible event logs that do not require relational joins or ACID rollbacks with `LOAN` / `BOOK`.
  * **Fast Key Lookup for JWT Revocation**: Checking `revoked_tokens.findOne({ jti })` on authenticated requests is a single indexed lookup without touching MySQL transactional tables.

---

## 3. Comparison Matrix for Academic Evaluation

| Feature / Consideration | MySQL 8.0 (Relational) | MongoDB 7.0 (Document) |
| :--- | :--- | :--- |
| **Data Nature** | Structured, normalized (3NF), relational | Semi-structured, polymorphic, array-rich |
| **Consistency Model** | Strict ACID (Immediate Consistency) | Tunable (BASE, Eventual / Read Concern) |
| **Transaction Scope** | Multi-table ACID (Loans, Fines, Copies) | Single-document atomic, multi-document transactions |
| **Schema** | Rigid DDL (Enforced by DBMS engine) | Flexible BSON (Evolves with code) |
| **Primary Project Use** | Inventory, Circulation, Member roles, Fines | Full-text NLP search, Sentiment logs, Preferences |
| **Key Performance Strength** | Referential integrity, complex relational joins | High write throughput, array filtering, text indexing |
