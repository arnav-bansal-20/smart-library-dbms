-- ============================================================================
-- SMART LIBRARY MANAGEMENT SYSTEM - DATABASE VIEWS
-- Database: smart_library_db
-- ============================================================================

USE smart_library_db;

DROP VIEW IF EXISTS overdue_books_view;
DROP VIEW IF EXISTS member_loan_summary_view;
DROP VIEW IF EXISTS popular_books_view;

-- ============================================================================
-- VIEW 1: overdue_books_view
-- Purpose: Identifies all active loans that have passed their due date.
-- Computes the exact days overdue and expected fine as of today.
-- Used by: Librarian console, automated notification systems.
-- ============================================================================
CREATE VIEW overdue_books_view AS
SELECT 
    l.loan_id,
    m.member_id,
    m.name AS member_name,
    m.email AS member_email,
    m.phone_number AS member_phone,
    b.book_id,
    b.title AS book_title,
    b.isbn,
    c.category_name,
    l.issue_date,
    l.due_date,
    DATEDIFF(CURDATE(), l.due_date) AS days_overdue,
    ROUND(DATEDIFF(CURDATE(), l.due_date) * 2.00, 2) AS estimated_fine_rs,
    l.status AS loan_status
FROM LOAN l
JOIN MEMBER m ON l.member_id = m.member_id
JOIN BOOK b ON l.book_id = b.book_id
JOIN CATEGORY c ON b.category_id = c.category_id
WHERE (l.status = 'overdue' OR (l.status = 'issued' AND l.due_date < CURDATE()))
  AND l.return_date IS NULL;

-- ============================================================================
-- VIEW 2: member_loan_summary_view
-- Purpose: Aggregated activity profile for every member.
-- Aggregates total books borrowed, active loans, overdue loans, and fine amounts.
-- Demonstrates: LEFT JOINs, conditional aggregates with CASE WHEN, COALESCE.
-- ============================================================================
CREATE VIEW member_loan_summary_view AS
SELECT 
    m.member_id,
    m.name AS member_name,
    m.email,
    m.role,
    m.join_date,
    COUNT(l.loan_id) AS total_loans_count,
    COUNT(CASE WHEN l.status = 'issued' AND l.due_date >= CURDATE() THEN 1 END) AS active_loans_count,
    COUNT(CASE WHEN (l.status = 'overdue' OR (l.status = 'issued' AND l.due_date < CURDATE())) AND l.return_date IS NULL THEN 1 END) AS overdue_loans_count,
    COUNT(CASE WHEN l.status = 'returned' THEN 1 END) AS returned_loans_count,
    COALESCE(SUM(fp.amount), 0.00) AS total_fines_accrued,
    COALESCE(SUM(CASE WHEN fp.paid_status = 'pending' THEN fp.amount ELSE 0.00 END), 0.00) AS total_fines_pending,
    COALESCE(SUM(CASE WHEN fp.paid_status = 'paid' THEN fp.amount ELSE 0.00 END), 0.00) AS total_fines_paid
FROM MEMBER m
LEFT JOIN LOAN l ON m.member_id = l.member_id
LEFT JOIN FINE_PAYMENT fp ON l.loan_id = fp.loan_id
GROUP BY m.member_id, m.name, m.email, m.role, m.join_date;

-- ============================================================================
-- VIEW 3: popular_books_view
-- Purpose: Ranks books by demand (borrow frequency) and reader appreciation.
-- Merges loan volume, average star ratings, review count, and current stock.
-- Used by: Home page recommendations and library acquisition analytics.
-- ============================================================================
CREATE VIEW popular_books_view AS
SELECT 
    b.book_id,
    b.title,
    b.isbn,
    b.publisher,
    c.category_name,
    COUNT(DISTINCT l.loan_id) AS total_times_borrowed,
    ROUND(AVG(r.rating), 2) AS average_rating,
    COUNT(DISTINCT r.review_id) AS total_reviews,
    b.total_copies,
    b.available_copies,
    CASE 
        WHEN b.available_copies > 0 THEN 'In Stock'
        ELSE 'Out of Stock'
    END AS stock_status
FROM BOOK b
JOIN CATEGORY c ON b.category_id = c.category_id
LEFT JOIN LOAN l ON b.book_id = l.book_id
LEFT JOIN REVIEW r ON b.book_id = r.book_id
GROUP BY b.book_id, b.title, b.isbn, b.publisher, c.category_name, b.total_copies, b.available_copies
ORDER BY total_times_borrowed DESC, average_rating DESC;
