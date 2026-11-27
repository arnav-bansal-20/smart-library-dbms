-- ============================================================================
-- SMART LIBRARY MANAGEMENT SYSTEM - SHOWCASE DBMS QUERIES
-- Database: smart_library_db
-- Demonstrates: Multi-table JOINs, Subqueries, GROUP BY / HAVING, Aggregates, Window Functions
-- ============================================================================

USE smart_library_db;

-- ============================================================================
-- QUERY 1: Multi-Table JOIN with String Aggregation
-- Goal: Comprehensive Catalog Overview including all co-authors and category.
-- DBMS Concepts Demonstrated:
--   - INNER JOIN across 4 tables (BOOK, CATEGORY, BOOK_AUTHOR, AUTHOR)
--   - GROUP_CONCAT with ORDER BY to concatenate multiple authors into one string
--   - GROUP BY on primary key attributes
-- ============================================================================
SELECT 
    b.book_id,
    b.isbn,
    b.title,
    c.category_name,
    GROUP_CONCAT(a.author_name ORDER BY ba.author_order SEPARATOR ', ') AS authors,
    b.publisher,
    b.total_copies,
    b.available_copies
FROM BOOK b
JOIN CATEGORY c ON b.category_id = c.category_id
JOIN BOOK_AUTHOR ba ON b.book_id = ba.book_id
JOIN AUTHOR a ON ba.author_id = a.author_id
GROUP BY b.book_id, b.isbn, b.title, c.category_name, b.publisher, b.total_copies, b.available_copies
ORDER BY c.category_name ASC, b.title ASC;

-- ============================================================================
-- QUERY 2: Subquery with NOT EXISTS (Set Difference / Anti-Join)
-- Goal: Find all books that have NEVER been borrowed by any member.
-- DBMS Concepts Demonstrated:
--   - Correlated Subquery with NOT EXISTS
--   - Demonstrates relational completeness and inventory audit
-- ============================================================================
SELECT 
    b.book_id,
    b.title,
    b.isbn,
    c.category_name,
    b.total_copies,
    b.available_copies
FROM BOOK b
JOIN CATEGORY c ON b.category_id = c.category_id
WHERE NOT EXISTS (
    SELECT 1 
    FROM LOAN l 
    WHERE l.book_id = b.book_id
)
ORDER BY b.title ASC;

-- ============================================================================
-- QUERY 3: GROUP BY with HAVING & Aggregates
-- Goal: Identify high-volume readers who have borrowed at least 2 books 
--       and calculate their average borrowing rate and overdue percentage.
-- DBMS Concepts Demonstrated:
--   - Aggregation functions: COUNT, SUM, ROUND
--   - Conditional aggregation with CASE expression
--   - HAVING filter applied after grouping
-- ============================================================================
SELECT 
    m.member_id,
    m.name AS member_name,
    m.email,
    COUNT(l.loan_id) AS total_borrowed,
    SUM(CASE WHEN l.status = 'returned' THEN 1 ELSE 0 END) AS returned_count,
    SUM(CASE WHEN l.status = 'overdue' OR (l.status = 'issued' AND l.due_date < CURDATE()) THEN 1 ELSE 0 END) AS overdue_count,
    ROUND(
        (SUM(CASE WHEN l.status = 'overdue' OR (l.status = 'issued' AND l.due_date < CURDATE()) THEN 1.0 ELSE 0.0 END) / COUNT(l.loan_id)) * 100, 
        1
    ) AS overdue_rate_percent
FROM MEMBER m
JOIN LOAN l ON m.member_id = l.member_id
GROUP BY m.member_id, m.name, m.email
HAVING COUNT(l.loan_id) >= 2
ORDER BY total_borrowed DESC;

-- ============================================================================
-- QUERY 4: Advanced Window Function (DENSE_RANK / ROW_NUMBER)
-- Goal: Top-ranked book within each category based on total borrow count.
-- DBMS Concepts Demonstrated:
--   - Common Table Expressions (CTE) with WITH clause
--   - Window Function: DENSE_RANK() OVER (PARTITION BY ... ORDER BY ...)
--   - Filtering on ranked partitions
-- ============================================================================
WITH CategoryBookBorrowStats AS (
    SELECT 
        c.category_name,
        b.book_id,
        b.title,
        COUNT(l.loan_id) AS borrow_count,
        DENSE_RANK() OVER (
            PARTITION BY c.category_id 
            ORDER BY COUNT(l.loan_id) DESC, b.title ASC
        ) as category_rank
    FROM BOOK b
    JOIN CATEGORY c ON b.category_id = c.category_id
    LEFT JOIN LOAN l ON b.book_id = l.book_id
    GROUP BY c.category_id, c.category_name, b.book_id, b.title
)
SELECT 
    category_name,
    title AS most_popular_book,
    borrow_count
FROM CategoryBookBorrowStats
WHERE category_rank = 1
ORDER BY category_name ASC;

-- ============================================================================
-- QUERY 5: Financial & Inventory Audit Query
-- Goal: Category-wise breakdown of total book inventory value, borrow demand, 
--       accumulated fines, and fine recovery rate.
-- DBMS Concepts Demonstrated:
--   - Multi-level LEFT JOINs preserving unmatched category records
--   - Aggregating financial metrics across junction boundaries
--   - Mathematical expressions with NULL-handling (COALESCE)
-- ============================================================================
SELECT 
    c.category_name,
    COUNT(DISTINCT b.book_id) AS distinct_titles,
    SUM(b.total_copies) AS total_inventory_copies,
    SUM(b.available_copies) AS copies_available_now,
    COUNT(DISTINCT l.loan_id) AS historical_loans,
    COALESCE(SUM(fp.amount), 0.00) AS total_fines_accrued_rs,
    COALESCE(SUM(CASE WHEN fp.paid_status = 'paid' THEN fp.amount ELSE 0.00 END), 0.00) AS fines_collected_rs,
    COALESCE(SUM(CASE WHEN fp.paid_status = 'pending' THEN fp.amount ELSE 0.00 END), 0.00) AS fines_outstanding_rs,
    ROUND(
        COALESCE(SUM(CASE WHEN fp.paid_status = 'paid' THEN fp.amount ELSE 0.00 END), 0.00) / 
        NULLIF(SUM(fp.amount), 0.00) * 100, 
        2
    ) AS fine_recovery_percentage
FROM CATEGORY c
LEFT JOIN BOOK b ON c.category_id = b.category_id
LEFT JOIN LOAN l ON b.book_id = l.book_id
LEFT JOIN FINE_PAYMENT fp ON l.loan_id = fp.loan_id
GROUP BY c.category_id, c.category_name
ORDER BY total_fines_accrued_rs DESC, total_inventory_copies DESC;
