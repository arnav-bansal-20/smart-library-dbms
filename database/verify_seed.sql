-- ============================================================================
-- Seed & Integrity Verification Script (MySQL)
-- Checks:
--   1. available_copies = total_copies - active_loans - ready_holds for all books
--   2. No FINE_PAYMENT rows exist on unreturned loans (return_date IS NULL)
--   3. Expected seeded counts for BOOK and REVIEW
-- ============================================================================

SELECT
    CASE
        WHEN COUNT(*) = 0 THEN 'PASS: All books satisfy available_copies = total_copies - active_loans - ready_holds'
        ELSE CONCAT('FAIL: ', COUNT(*), ' book(s) have inventory mismatch')
    END AS check_inventory_consistency
FROM BOOK b
LEFT JOIN (
    SELECT book_id, COUNT(*) AS active_loans
    FROM LOAN
    WHERE status IN ('issued', 'overdue')
    GROUP BY book_id
) l ON l.book_id = b.book_id
LEFT JOIN (
    SELECT book_id, COUNT(*) AS ready_holds
    FROM RESERVATION
    WHERE status = 'ready'
    GROUP BY book_id
) r ON r.book_id = b.book_id
WHERE b.available_copies <> (b.total_copies - COALESCE(l.active_loans, 0) - COALESCE(r.ready_holds, 0));

SELECT
    CASE
        WHEN COUNT(*) = 0 THEN 'PASS: Zero fines exist on unreturned loans'
        ELSE CONCAT('FAIL: ', COUNT(*), ' fine(s) attached to unreturned loans')
    END AS check_no_fines_on_unreturned_loans
FROM FINE_PAYMENT fp
JOIN LOAN l ON l.loan_id = fp.loan_id
WHERE l.return_date IS NULL;

SELECT
    CASE
        WHEN COUNT(*) >= 38 THEN CONCAT('PASS: BOOK count = ', COUNT(*))
        ELSE CONCAT('FAIL: Expected >= 38 books, found ', COUNT(*))
    END AS check_book_count
FROM BOOK;

SELECT
    CASE
        WHEN COUNT(*) >= 28 THEN CONCAT('PASS: REVIEW count = ', COUNT(*))
        ELSE CONCAT('FAIL: Expected >= 28 reviews, found ', COUNT(*))
    END AS check_review_count
FROM REVIEW;
