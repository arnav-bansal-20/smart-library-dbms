-- ============================================================================
-- SMART LIBRARY MANAGEMENT SYSTEM - ADVANCED MYSQL TRIGGERS
-- Database: smart_library_db
-- ============================================================================

USE smart_library_db;

DROP TRIGGER IF EXISTS trg_after_loan_insert_decrement_copies;
DROP TRIGGER IF EXISTS trg_after_loan_update_increment_copies;
DROP TRIGGER IF EXISTS trg_after_loan_update_calculate_fine;

DELIMITER $$

-- ============================================================================
-- TRIGGER 1: trg_after_loan_insert_decrement_copies
-- Event: AFTER INSERT ON LOAN
-- Purpose: Automatically decrement available_copies in BOOK when a book is issued.
-- DBMS Concept: Automated referential inventory consistency / Data integrity.
-- ============================================================================
CREATE TRIGGER trg_after_loan_insert_decrement_copies
AFTER INSERT ON LOAN
FOR EACH ROW
BEGIN
    IF NEW.status = 'issued' THEN
        UPDATE BOOK
        SET available_copies = available_copies - 1
        WHERE book_id = NEW.book_id AND available_copies > 0;
    END IF;
END$$

-- ============================================================================
-- TRIGGER 2: trg_after_loan_update_increment_copies
-- Event: AFTER UPDATE ON LOAN
-- Purpose: Automatically increment available_copies in BOOK when a book is returned.
-- Ensures available_copies never exceeds total_copies.
-- ============================================================================
CREATE TRIGGER trg_after_loan_update_increment_copies
AFTER UPDATE ON LOAN
FOR EACH ROW
BEGIN
    -- Check if the loan status transitioned from non-returned to 'returned'
    IF OLD.status != 'returned' AND NEW.status = 'returned' THEN
        UPDATE BOOK
        SET available_copies = available_copies + 1
        WHERE book_id = NEW.book_id AND available_copies < total_copies;
    END IF;
END$$

-- ============================================================================
-- TRIGGER 3: trg_after_loan_update_calculate_fine
-- Event: AFTER UPDATE ON LOAN
-- Purpose: Auto-calculate fine when a book is returned after its due_date.
-- Business Rule: Rs. 2.00 fine per day overdue.
-- DBMS Concept: Automated reactive business rule enforcement.
-- ============================================================================
CREATE TRIGGER trg_after_loan_update_calculate_fine
AFTER UPDATE ON LOAN
FOR EACH ROW
BEGIN
    DECLARE days_overdue INT DEFAULT 0;
    DECLARE fine_amt DECIMAL(10, 2) DEFAULT 0.00;
    
    -- When a book is marked returned and was returned past due date
    IF NEW.status = 'returned' AND NEW.return_date IS NOT NULL AND NEW.return_date > NEW.due_date THEN
        SET days_overdue = DATEDIFF(NEW.return_date, NEW.due_date);
        SET fine_amt = days_overdue * 2.00;
        
        -- Insert fine record or update if one already existed
        INSERT INTO FINE_PAYMENT (loan_id, amount, paid_status, payment_date)
        VALUES (NEW.loan_id, fine_amt, 'pending', NULL)
        ON DUPLICATE KEY UPDATE 
            amount = fine_amt,
            paid_status = IF(paid_status = 'paid', 'paid', 'pending');
    END IF;
END$$

DELIMITER ;
