# DBMS & Full-Stack Viva Voce Q&A Cheat Sheet

Prepared for students presenting the **Smart Library Management System with NLP-Powered Search**.

---

## 🏛️ Category 1: Relational Database Concepts & Normalization

### Q1: What is 3NF, and how is your database normalized to 3NF?
**Answer**:
A relation is in **3NF** if:
1. It is in 2NF (all non-key attributes are fully functionally dependent on the entire candidate key, no partial dependencies).
2. It has **no transitive dependencies** ($X \rightarrow Y$ and $Y \rightarrow Z$). Every non-prime attribute must depend *only* on the primary key, directly and non-transitively.

In our schema:
- Multi-author textbooks are factored into `BOOK_AUTHOR (book_id, author_id, author_order)`. `author_order` depends on both keys (2NF).
- Category metadata (`description`) is stored in `CATEGORY`, not in `BOOK`. If it were in `BOOK`, modifying a category description would cause update anomalies across hundreds of rows (3NF).
- Fines are isolated in `FINE_PAYMENT` with a unique foreign key to `LOAN` (0..1 relationship) rather than keeping nullable fine columns inside `LOAN`.

---

### Q2: What is the difference between a Candidate Key, Super Key, and Primary Key?
**Answer**:
- **Super Key**: Any set of attributes that uniquely identifies a row in a table (can include extra, redundant columns).
- **Candidate Key**: A minimal super key with no redundant attributes (e.g. `book_id` and `isbn` in `BOOK`).
- **Primary Key**: The specific candidate key chosen by the database designer as the principal identifier (e.g. `book_id`).

---

### Q3: What is Referential Integrity, and what foreign key constraints did you use?
**Answer**:
Referential integrity dictates that a foreign key value in a child table must either match a valid primary key in the referenced parent table or be `NULL`.
In our schema:
- `ON DELETE RESTRICT`: Used on `CATEGORY` and `BOOK`. Prevents accidental deletion of a category or book if active loans or catalog references exist.
- `ON DELETE CASCADE`: Used on `BOOK_AUTHOR`, `FINE_PAYMENT`, and `REVIEW`. Deleting a loan removes its associated fine payment record automatically.

---

### Q4: How are Indexes implemented internally in MySQL, and where did you place them?
**Answer**:
In MySQL InnoDB, secondary indexes are implemented as **B+ Trees**. The leaf nodes of the secondary B+ tree store the indexed column value and the primary key pointer (clustered index key).
We created B+ tree indexes on:
- `BOOK(title)`, `BOOK(isbn)`, and `BOOK(category_id)` for high-speed catalog lookups ($O(\log N)$ instead of full table scans $O(N)$).
- `LOAN(member_id)` and `LOAN(due_date)` for fast active borrow checks and overdue query filtering.

---

## ⚙️ Category 2: Triggers, Stored Procedures & Transactions

### Q5: What is the difference between a Trigger and a Stored Procedure?
**Answer**:
- **Trigger**: An Event-Condition-Action (ECA) rule executed **automatically/implicitly** by the DBMS engine in response to DML operations (`INSERT`, `UPDATE`, `DELETE`). It takes no input/output parameters.
- **Stored Procedure**: A pre-compiled collection of SQL statements executed **explicitly** by an application using `CALL procedure_name(args)`. It accepts `IN`, `OUT`, and `INOUT` parameters and can manage explicit transaction boundaries (`START TRANSACTION`, `COMMIT`, `ROLLBACK`).

---

### Q6: What triggers did you implement, and why?
**Answer**:
We implemented 3 triggers in [database/triggers.sql](../database/triggers.sql):
1. `trg_after_loan_insert_decrement_copies`: `AFTER INSERT ON LOAN` — decrements `available_copies` in `BOOK` by 1.
2. `trg_after_loan_update_increment_copies`: `AFTER UPDATE ON LOAN` — increments `available_copies` when status becomes `'returned'`.
3. `trg_after_loan_update_calculate_fine`: `AFTER UPDATE ON LOAN` — automatically calculates $\text{DATEDIFF(return\_date, due\_date)} \times 2.00$ and inserts a record into `FINE_PAYMENT` if a book is returned late.

---

### Q7: How does your stored procedure `issue_book` maintain ACID properties?
**Answer**:
- **Atomicity**: Wrapped in `START TRANSACTION ... COMMIT`. If any step fails (e.g. member has 3 loans or unpaid fines), the entire transaction executes `ROLLBACK`.
- **Consistency**: Enforces business rules before writing: maximum 3 active loans, no unpaid fines, and copies available $> 0$.
- **Isolation**: Uses `SELECT available_copies FROM BOOK WHERE book_id = ... FOR UPDATE` (Pessimistic Row-Level Lock), preventing race conditions where two simultaneous transactions could issue the last remaining copy.
- **Durability**: Upon `COMMIT`, InnoDB writes the transaction to the redo log (WAL) on disk.

---

### Q8: What is a Database View, and why did you use `overdue_books_view`?
**Answer**:
A view is a **virtual table** whose contents are defined by a stored SQL query. It does not store physical data on disk (unless materialized); rather, it executes dynamically when queried.
Benefits:
- **Security & Abstraction**: Simplifies complex multi-table joins into a single `SELECT * FROM overdue_books_view`.
- **Centralized Logic**: The formula for calculating overdue days and fine amounts ($\text{days} \times 2.00$) is defined in one place in the database rather than duplicated across multiple application endpoints.

---

## 🍃 Category 3: NoSQL & Hybrid Integration

### Q9: Why did you integrate MongoDB alongside MySQL? Why not store everything in MySQL?
**Answer**:
We adopted a **Polyglot Persistence** architecture:
1. **Unstructured Data**: Full review paragraphs in `reviews_text` and tag arrays in `book_metadata` are variable in length. Storing them in MongoDB prevents bloating MySQL InnoDB buffer pools with massive text fields.
2. **High-Throughput Telemetry**: Search logs (`search_logs`) require high write throughput. Relational foreign key and transaction overhead are unnecessary for telemetry data; MongoDB handles append-only logging efficiently.
3. **Array Operations**: User reading history and favorite categories are lists. Updating a member's reading list in MongoDB is a single atomic `$push` operation with zero joins.

---

### Q10: How are MySQL and MongoDB linked without foreign keys?
**Answer**:
They are **logically linked** at the application service layer (FastAPI):
- The MongoDB collection `book_metadata` uses the MySQL `BOOK.book_id` as its primary document `_id`.
- The MongoDB collection `reviews_text` stores integer attributes `book_id` and `member_id`.
- When fetching a book detail, FastAPI reads the relational entity from MySQL and merges it with the document metadata from MongoDB by `book_id`.

---

## 🤖 Category 4: NLP (TF-IDF, Cosine Similarity & VADER)

### Q11: How does your Natural Language Search work?
**Answer**:
1. **Preprocessing**: The search query is converted to lowercase, non-alphanumeric characters are removed, English stopwords (*in, on, the*) are filtered out, and words are lemmatized/stemmed to their root form.
2. **TF-IDF Vectorization**: We use `scikit-learn`'s `TfidfVectorizer` (unigrams + bigrams) fitted over the MongoDB `book_metadata` corpus.
   $$\text{TF-IDF}(t, d, D) = \text{TF}(t, d) \times \log\left(\frac{N}{|\{d \in D : t \in d\}|}\right)$$
3. **Cosine Similarity**: We calculate the angular similarity between the query vector $Q$ and each book document vector $D$:
   $$\text{Similarity}(Q, D) = \frac{Q \cdot D}{\|Q\| \|D\|}$$
4. **Ranking**: Books are returned ranked by similarity score ($0.0$ to $1.0$).

---

### Q12: How does VADER sentiment analysis work on reviews?
**Answer**:
**VADER** (Valence Aware Dictionary and sEntiment Reasoner) is a rule-based sentiment analysis model specialized for expressing sentiments in text.
It evaluates word valence scores from a validated sentiment lexicon and computes a normalized compound polarity score between $-1.0$ (most negative) and $+1.0$ (most positive):
$$\text{Compound Score} = \frac{\sum \text{Valence}}{\sqrt{(\sum \text{Valence})^2 + 15}}$$
- $\ge +0.05 \rightarrow$ **Positive**
- $\le -0.05 \rightarrow$ **Negative**
- Between $-0.05$ and $+0.05 \rightarrow$ **Neutral**

---

### Q13: How does your recommendation engine work?
**Answer**:
It is a **Content-Based Filtering** recommender:
1. It queries the member's past loan history from MySQL `LOAN` and reading history from MongoDB `user_preferences`.
2. It fetches the TF-IDF feature vectors of the books the member previously read and calculates the **mean centroid vector** representing the user's reading interests.
3. It computes the cosine similarity between this user interest vector and all unborrowed books in the library.
4. It excludes books the user has already read and returns the top 6 most similar titles.
