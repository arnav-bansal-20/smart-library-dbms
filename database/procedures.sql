-- ============================================================================
-- SMART LIBRARY MANAGEMENT SYSTEM - STORED PROCEDURES
-- Database: smart_library_db
-- Includes Smart Reservation & Waitlist System integration
-- ============================================================================

USE smart_library_db;

DROP PROCEDURE IF EXISTS expire_book_reservations;
DROP PROCEDURE IF EXISTS issue_book;
DROP PROCEDURE IF EXISTS return_book;

DELIMITER $$

-- ============================================================================
-- HELPER PROCEDURE: expire_book_reservations
-- Must be called inside an open transaction holding BOOK row lock FOR UPDATE.
-- 1. Expires any 'ready' holds for p_book_id where expires_at < NOW(6),
--    releasing their held copies back to BOOK.available_copies.
-- 2. While BOOK.available_copies > 0, allocates copies in deterministic FIFO
--    order (reserved_at ASC, reservation_id ASC) to eligible 'waiting' members
--    (active loans < 3 and zero unpaid fines), setting a 48-hour pickup window.
-- ============================================================================
CREATE PROCEDURE expire_book_reservations(
    IN p_book_id INT
)
BEGIN
    DECLARE v_res_id INT;
    DECLARE v_avail INT DEFAULT 0;
    DECLARE v_done INT DEFAULT 0;

    -- Cursor to release any expired 'ready' holds for this book
    DECLARE cur_expired CURSOR FOR
        SELECT reservation_id
        FROM RESERVATION
        WHERE book_id = p_book_id
          AND status = 'ready'
          AND expires_at IS NOT NULL
          AND expires_at < NOW(6)
        FOR UPDATE;

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = 1;

    OPEN cur_expired;
    expire_loop: LOOP
        FETCH cur_expired INTO v_res_id;
        IF v_done = 1 THEN
            LEAVE expire_loop;
        END IF;

        UPDATE RESERVATION
        SET status = 'expired'
        WHERE reservation_id = v_res_id;

        UPDATE BOOK
        SET available_copies = available_copies + 1
        WHERE book_id = p_book_id AND available_copies < total_copies;
    END LOOP;
    CLOSE cur_expired;

    -- Now allocate any free copies to the first eligible 'waiting' member(s)
    alloc_loop: LOOP
        SELECT available_copies INTO v_avail
        FROM BOOK
        WHERE book_id = p_book_id;

        IF v_avail IS NULL OR v_avail <= 0 THEN
            LEAVE alloc_loop;
        END IF;

        SET v_res_id = NULL;
        SELECT r.reservation_id INTO v_res_id
        FROM RESERVATION r
        WHERE r.book_id = p_book_id
          AND r.status = 'waiting'
          AND (
              SELECT COUNT(*) FROM LOAN l
              WHERE l.member_id = r.member_id AND l.status IN ('issued', 'overdue')
          ) < 3
          AND NOT EXISTS (
              SELECT 1 FROM FINE_PAYMENT fp
              JOIN LOAN l2 ON fp.loan_id = l2.loan_id
              WHERE l2.member_id = r.member_id AND fp.paid_status = 'pending'
          )
        ORDER BY r.reserved_at ASC, r.reservation_id ASC
        LIMIT 1
        FOR UPDATE;

        IF v_res_id IS NULL THEN
            LEAVE alloc_loop;
        END IF;

        UPDATE RESERVATION
        SET status = 'ready',
            ready_at = NOW(6),
            expires_at = DATE_ADD(NOW(6), INTERVAL 48 HOUR)
        WHERE reservation_id = v_res_id;

        UPDATE BOOK
        SET available_copies = available_copies - 1
        WHERE book_id = p_book_id AND available_copies > 0;
    END LOOP;
END$$

-- ============================================================================
-- STORED PROCEDURE 1: issue_book
-- Enforces ACID validations + reservation hold fulfillment:
--   1. Member must exist.
--   2. Member must have < 3 active loans.
--   3. Member must have zero unpaid fines.
--   4. Locks BOOK FOR UPDATE & expires stale 'ready' holds first.
--   5. If member holds an active 'ready' reservation for this book, fulfills it;
--      otherwise requires BOOK.available_copies > 0 (cannot bypass holds).
-- ============================================================================
CREATE PROCEDURE issue_book(
    IN p_member_id INT,
    IN p_book_id INT,
    OUT p_status_code INT,
    OUT p_message VARCHAR(255)
)
proc_body: BEGIN
    DECLARE v_member_exists INT DEFAULT 0;
    DECLARE v_active_loans INT DEFAULT 0;
    DECLARE v_unpaid_fines INT DEFAULT 0;
    DECLARE v_available_copies INT DEFAULT 0;
    DECLARE v_ready_res_id INT DEFAULT NULL;
    DECLARE v_loan_duration INT DEFAULT 14;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_status_code = 1;
        SET p_message = 'Transaction aborted: An internal database error occurred.';
    END;

    START TRANSACTION;

    -- 1. Check if member exists
    SELECT COUNT(*) INTO v_member_exists
    FROM MEMBER
    WHERE member_id = p_member_id;

    IF v_member_exists = 0 THEN
        ROLLBACK;
        SET p_status_code = 1;
        SET p_message = 'Issue failed: Member ID does not exist.';
        LEAVE proc_body;
    END IF;

    -- 2. Check active loans count (max 3 allowed)
    SELECT COUNT(*) INTO v_active_loans
    FROM LOAN
    WHERE member_id = p_member_id AND status IN ('issued', 'overdue');

    IF v_active_loans >= 3 THEN
        ROLLBACK;
        SET p_status_code = 1;
        SET p_message = CONCAT('Issue failed: Member reached maximum loan limit (3 active loans). Current: ', v_active_loans);
        LEAVE proc_body;
    END IF;

    -- 3. Check for any unpaid/pending fines
    SELECT COUNT(*) INTO v_unpaid_fines
    FROM FINE_PAYMENT fp
    JOIN LOAN l ON fp.loan_id = l.loan_id
    WHERE l.member_id = p_member_id AND fp.paid_status = 'pending';

    IF v_unpaid_fines > 0 THEN
        ROLLBACK;
        SET p_status_code = 1;
        SET p_message = 'Issue failed: Member has outstanding unpaid fines. Fines must be cleared first.';
        LEAVE proc_body;
    END IF;

    -- 4. Lock BOOK row FOR UPDATE to prevent race conditions
    SELECT available_copies INTO v_available_copies
    FROM BOOK
    WHERE book_id = p_book_id
    FOR UPDATE;

    IF v_available_copies IS NULL THEN
        ROLLBACK;
        SET p_status_code = 1;
        SET p_message = 'Issue failed: Book ID does not exist.';
        LEAVE proc_body;
    END IF;

    -- Expire stale 'ready' holds for this book atomically
    CALL expire_book_reservations(p_book_id);

    -- Check if this member holds a 'ready' reservation for this book
    SELECT reservation_id INTO v_ready_res_id
    FROM RESERVATION
    WHERE book_id = p_book_id
      AND member_id = p_member_id
      AND status = 'ready'
    LIMIT 1
    FOR UPDATE;

    IF v_ready_res_id IS NOT NULL THEN
        -- Fulfill reservation & release held slot so AFTER INSERT trigger nets 0 change
        UPDATE RESERVATION
        SET status = 'fulfilled',
            fulfilled_at = NOW(6)
        WHERE reservation_id = v_ready_res_id;

        UPDATE BOOK
        SET available_copies = available_copies + 1
        WHERE book_id = p_book_id AND available_copies < total_copies;
    ELSE
        -- Re-read free shelf copies after expiry sweep
        SELECT available_copies INTO v_available_copies
        FROM BOOK
        WHERE book_id = p_book_id;

        IF v_available_copies <= 0 THEN
            ROLLBACK;
            SET p_status_code = 1;
            SET p_message = 'Issue failed: No copies currently available (remaining copies may be reserved).';
            LEAVE proc_body;
        END IF;
    END IF;

    -- 5. Record loan (AFTER INSERT trigger decrements available_copies by 1)
    INSERT INTO LOAN (member_id, book_id, issue_date, due_date, return_date, status)
    VALUES (p_member_id, p_book_id, CURDATE(), DATE_ADD(CURDATE(), INTERVAL v_loan_duration DAY), NULL, 'issued');

    COMMIT;
    SET p_status_code = 0;
    SET p_message = CONCAT('Success: Book ', p_book_id, ' issued to member ', p_member_id, ' due on ', DATE_ADD(CURDATE(), INTERVAL v_loan_duration DAY));
END proc_body$$

-- ============================================================================
-- STORED PROCEDURE 2: return_book
-- 1. Validates loan existence and status.
-- 2. Locks BOOK row FOR UPDATE.
-- 3. Updates loan status to 'returned' (triggers increment available_copies & fine).
-- 4. Expires stale holds & automatically allocates returned copy to first
--    eligible 'waiting' member in FIFO queue.
-- ============================================================================
CREATE PROCEDURE return_book(
    IN p_loan_id INT,
    OUT p_status_code INT,
    OUT p_message VARCHAR(255)
)
proc_body: BEGIN
    DECLARE v_current_status VARCHAR(30);
    DECLARE v_due_date DATE;
    DECLARE v_book_id INT;
    DECLARE v_avail INT DEFAULT 0;
    DECLARE v_days_overdue INT DEFAULT 0;
    DECLARE v_fine_amt DECIMAL(10, 2) DEFAULT 0.00;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_status_code = 1;
        SET p_message = 'Return failed: An internal database error occurred.';
    END;

    START TRANSACTION;

    -- Validate and lock loan
    SELECT status, due_date, book_id
    INTO v_current_status, v_due_date, v_book_id
    FROM LOAN
    WHERE loan_id = p_loan_id
    FOR UPDATE;

    IF v_current_status IS NULL THEN
        ROLLBACK;
        SET p_status_code = 1;
        SET p_message = 'Return failed: Loan ID does not exist.';
        LEAVE proc_body;
    END IF;

    IF v_current_status = 'returned' THEN
        ROLLBACK;
        SET p_status_code = 1;
        SET p_message = 'Return failed: This book has already been marked as returned.';
        LEAVE proc_body;
    END IF;

    -- Lock BOOK row FOR UPDATE before trigger increments available_copies
    SELECT available_copies INTO v_avail
    FROM BOOK
    WHERE book_id = v_book_id
    FOR UPDATE;

    -- Update loan record (triggers increment available_copies & calculate fine)
    UPDATE LOAN
    SET return_date = CURDATE(),
        status = 'returned'
    WHERE loan_id = p_loan_id;

    -- Automatically allocate returned copy to first eligible waiting member (if any)
    CALL expire_book_reservations(v_book_id);

    COMMIT;

    IF CURDATE() > v_due_date THEN
        SET v_days_overdue = DATEDIFF(CURDATE(), v_due_date);
        SET v_fine_amt = v_days_overdue * 2.00;
        SET p_status_code = 0;
        SET p_message = CONCAT('Book returned successfully. Return was ', v_days_overdue, ' days overdue. Late fine of Rs. ', v_fine_amt, ' generated.');
    ELSE
        SET p_status_code = 0;
        SET p_message = 'Book returned successfully on time. No fines incurred.';
    END IF;
END proc_body$$

DELIMITER ;
