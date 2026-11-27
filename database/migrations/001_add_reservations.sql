-- ============================================================================
-- MIGRATION 001: ADD SMART BOOK RESERVATION & WAITLIST SYSTEM
-- Safe, additive migration for existing databases (does NOT drop/reset tables).
-- ============================================================================

USE smart_library_db;

CREATE TABLE IF NOT EXISTS RESERVATION (
    reservation_id INT AUTO_INCREMENT PRIMARY KEY,
    member_id INT NOT NULL,
    book_id INT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'waiting',
    reserved_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    ready_at DATETIME(6) NULL,
    expires_at DATETIME(6) NULL,
    fulfilled_at DATETIME(6) NULL,
    cancelled_at DATETIME(6) NULL,
    active_flag TINYINT GENERATED ALWAYS AS (
        CASE WHEN status IN ('waiting', 'ready') THEN 1 ELSE NULL END
    ) STORED,
    CONSTRAINT fk_res_member FOREIGN KEY (member_id)
        REFERENCES MEMBER(member_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_res_book FOREIGN KEY (book_id)
        REFERENCES BOOK(book_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT chk_res_status CHECK (status IN ('waiting', 'ready', 'fulfilled', 'cancelled', 'expired')),
    CONSTRAINT uq_active_member_book UNIQUE (member_id, book_id, active_flag)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_res_book_fifo ON RESERVATION(book_id, status, reserved_at, reservation_id);
CREATE INDEX idx_res_member_status ON RESERVATION(member_id, status);
CREATE INDEX idx_res_expires ON RESERVATION(status, expires_at);
