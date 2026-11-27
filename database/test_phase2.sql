-- ============================================================================
-- SMART LIBRARY MANAGEMENT SYSTEM - PHASE 2 TEST SUITE & DEMO SCRIPT
-- Database: smart_library_db
-- Run this script to test all triggers, procedures, views, and integrity rules.
-- ============================================================================

USE smart_library_db;

-- ----------------------------------------------------------------------------
-- STEP 1: Verify Initial Availability of Book ID 7 (Machine Learning Yearning)
-- ----------------------------------------------------------------------------
SELECT book_id, title, total_copies, available_copies 
FROM BOOK 
WHERE book_id = 7;

-- ----------------------------------------------------------------------------
-- STEP 2: Test Stored Procedure `issue_book` (Success Case)
-- Issues Book 7 to Member 5 (Diya Patel - 0 unpaid fines, 1 active loan)
-- ----------------------------------------------------------------------------
CALL issue_book(5, 7, @status_code, @msg);
SELECT @status_code AS result_code, @msg AS result_message;

-- Verify Trigger 1 fired: available_copies should have decremented from 6 to 5
SELECT book_id, title, total_copies, available_copies 
FROM BOOK 
WHERE book_id = 7;

-- ----------------------------------------------------------------------------
-- STEP 3: Test Validation 1: Max 3 Active Loans Check
-- Member 5 already has 1 active loan + just got Book 7 (2 active loans).
-- Issue Book 8 to reach 3 active loans:
-- ----------------------------------------------------------------------------
CALL issue_book(5, 8, @status_code, @msg);
SELECT @status_code AS result_code, @msg AS result_message;

-- Now Member 5 has 3 active loans. Issuing a 4th book must fail:
CALL issue_book(5, 9, @status_code, @msg);
SELECT @status_code AS result_code, @msg AS result_message; 
-- Expected: Status 1, "Issue failed: Member reached maximum loan limit (3 active loans)"

-- ----------------------------------------------------------------------------
-- STEP 4: Test Validation 2: Member with Unpaid Fines Cannot Borrow
-- Member 8 has an unpaid fine on loan_id 5 (Rs. 14 pending).
-- Attempting to issue any book to Member 8 must be blocked.
-- ----------------------------------------------------------------------------
CALL issue_book(8, 3, @status_code, @msg);
SELECT @status_code AS result_code, @msg AS result_message;
-- Expected: Status 1, "Issue failed: Member has outstanding unpaid fines."

-- ----------------------------------------------------------------------------
-- STEP 5: Test Stored Procedure `return_book` and Trigger 3 (Fine Calculation)
-- Return overdue loan_id 6 (issued on 2026-10-01, due 2026-10-15).
-- ----------------------------------------------------------------------------
CALL return_book(6, @status_code, @msg);
SELECT @status_code AS result_code, @msg AS result_message;

-- Verify Trigger 2 fired: available_copies of Book 6 was incremented
SELECT book_id, title, total_copies, available_copies 
FROM BOOK 
WHERE book_id = 6;

-- Verify Trigger 3 fired: fine generated for loan 6 in FINE_PAYMENT
SELECT * 
FROM FINE_PAYMENT 
WHERE loan_id = 6;

-- ----------------------------------------------------------------------------
-- STEP 6: Query Database Views
-- ----------------------------------------------------------------------------
-- View 1: Current Overdue Books
SELECT * FROM overdue_books_view;

-- View 2: Member Activity & Fine Summary
SELECT * FROM member_loan_summary_view WHERE total_loans_count > 0;

-- View 3: Top 5 Popular Books
SELECT * FROM popular_books_view LIMIT 5;
