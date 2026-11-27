-- ============================================================================
-- SMART LIBRARY MANAGEMENT SYSTEM - RELATIONAL DATABASE SCHEMA (MySQL 8.0)
-- Fully Normalized to Third Normal Form (3NF)
-- Matches Project ER Diagram & Relational Schema Specifications
-- ============================================================================

CREATE DATABASE IF NOT EXISTS smart_library_db;
USE smart_library_db;

-- Disable foreign key checks during schema re-creation
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS RESERVATION;
DROP TABLE IF EXISTS FINE_PAYMENT;
DROP TABLE IF EXISTS REVIEW;
DROP TABLE IF EXISTS LOAN;
DROP TABLE IF EXISTS BOOK_AUTHOR;
DROP TABLE IF EXISTS BOOK;
DROP TABLE IF EXISTS AUTHOR;
DROP TABLE IF EXISTS CATEGORY;
DROP TABLE IF EXISTS MEMBER;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- 1. CATEGORY TABLE
-- Classifies books into genres/subjects
-- 3NF: No repeating groups, primary key determines all attributes
-- ============================================================================
CREATE TABLE CATEGORY (
    category_id INT AUTO_INCREMENT PRIMARY KEY,
    category_name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 2. AUTHOR TABLE
-- Stores individual author details
-- ============================================================================
CREATE TABLE AUTHOR (
    author_id INT AUTO_INCREMENT PRIMARY KEY,
    author_name VARCHAR(150) NOT NULL,
    nationality VARCHAR(100) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 3. BOOK TABLE
-- Stores core catalog items; references CATEGORY via FK
-- 3NF: publisher and category metadata are normalized
-- ============================================================================
CREATE TABLE BOOK (
    book_id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    isbn VARCHAR(20) NOT NULL UNIQUE,
    publisher VARCHAR(150) NOT NULL,
    category_id INT NOT NULL,
    total_copies INT NOT NULL DEFAULT 1,
    available_copies INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_book_category FOREIGN KEY (category_id) 
        REFERENCES CATEGORY(category_id) 
        ON DELETE RESTRICT 
        ON UPDATE CASCADE,
    CONSTRAINT chk_total_copies CHECK (total_copies >= 0),
    CONSTRAINT chk_available_copies CHECK (available_copies >= 0 AND available_copies <= total_copies)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 4. BOOK_AUTHOR TABLE (Junction Table for M:N Relationship)
-- Handles books with multiple authors and authors with multiple books
-- Composite Primary Key: (book_id, author_id)
-- ============================================================================
CREATE TABLE BOOK_AUTHOR (
    book_id INT NOT NULL,
    author_id INT NOT NULL,
    author_order INT NOT NULL DEFAULT 1,
    PRIMARY KEY (book_id, author_id),
    CONSTRAINT fk_ba_book FOREIGN KEY (book_id) 
        REFERENCES BOOK(book_id) 
        ON DELETE CASCADE 
        ON UPDATE CASCADE,
    CONSTRAINT fk_ba_author FOREIGN KEY (author_id) 
        REFERENCES AUTHOR(author_id) 
        ON DELETE RESTRICT 
        ON UPDATE CASCADE,
    CONSTRAINT chk_author_order CHECK (author_order >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 5. MEMBER TABLE
-- Library users: students, staff, librarians, and administrators
-- password_hash stored for secure JWT authentication in FastAPI
-- ============================================================================
CREATE TABLE MEMBER (
    member_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    phone_number VARCHAR(25) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL DEFAULT 'member',
    join_date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_member_role CHECK (role IN ('admin', 'librarian', 'member'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 6. LOAN TABLE
-- Tracks book borrowing transactions
-- Status lifecycle: 'issued' -> 'returned' or 'overdue'
-- ============================================================================
CREATE TABLE LOAN (
    loan_id INT AUTO_INCREMENT PRIMARY KEY,
    member_id INT NOT NULL,
    book_id INT NOT NULL,
    issue_date DATE NOT NULL,
    due_date DATE NOT NULL,
    return_date DATE NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'issued',
    CONSTRAINT fk_loan_member FOREIGN KEY (member_id) 
        REFERENCES MEMBER(member_id) 
        ON DELETE RESTRICT 
        ON UPDATE CASCADE,
    CONSTRAINT fk_loan_book FOREIGN KEY (book_id) 
        REFERENCES BOOK(book_id) 
        ON DELETE RESTRICT 
        ON UPDATE CASCADE,
    CONSTRAINT chk_loan_status CHECK (status IN ('issued', 'returned', 'overdue')),
    CONSTRAINT chk_loan_dates CHECK (due_date >= issue_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 7. FINE_PAYMENT TABLE
-- Optional 1:1 relationship with LOAN (only overdue returned loans incur fines)
-- loan_id is UNIQUE to guarantee at most one fine record per loan
-- ============================================================================
CREATE TABLE FINE_PAYMENT (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    loan_id INT NOT NULL UNIQUE,
    amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    paid_status VARCHAR(30) NOT NULL DEFAULT 'pending',
    payment_date DATE NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_fine_loan FOREIGN KEY (loan_id) 
        REFERENCES LOAN(loan_id) 
        ON DELETE CASCADE 
        ON UPDATE CASCADE,
    CONSTRAINT chk_fine_amount CHECK (amount >= 0.00),
    CONSTRAINT chk_paid_status CHECK (paid_status IN ('pending', 'paid', 'waived'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 8. REVIEW TABLE
-- Associative entity: Member rates a Book
-- Full review text and NLP sentiment are in MongoDB reviews_text
-- ============================================================================
CREATE TABLE REVIEW (
    review_id INT AUTO_INCREMENT PRIMARY KEY,
    member_id INT NOT NULL,
    book_id INT NOT NULL,
    rating INT NOT NULL,
    review_date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_review_member FOREIGN KEY (member_id) 
        REFERENCES MEMBER(member_id) 
        ON DELETE CASCADE 
        ON UPDATE CASCADE,
    CONSTRAINT fk_review_book FOREIGN KEY (book_id) 
        REFERENCES BOOK(book_id) 
        ON DELETE CASCADE 
        ON UPDATE CASCADE,
    CONSTRAINT chk_rating_range CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT uq_member_book_review UNIQUE (member_id, book_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- PERFORMANCE & SEARCH INDEXES
-- Indexing frequently filtered and joined columns
-- ============================================================================
CREATE INDEX idx_book_title ON BOOK(title);
CREATE INDEX idx_book_isbn ON BOOK(isbn);
CREATE INDEX idx_book_category ON BOOK(category_id);
CREATE INDEX idx_author_name ON AUTHOR(author_name);
CREATE INDEX idx_member_email ON MEMBER(email);
CREATE INDEX idx_member_role ON MEMBER(role);
CREATE INDEX idx_loan_member ON LOAN(member_id);
CREATE INDEX idx_loan_book ON LOAN(book_id);
CREATE INDEX idx_loan_status ON LOAN(status);
CREATE INDEX idx_loan_due_date ON LOAN(due_date);
CREATE INDEX idx_fine_paid_status ON FINE_PAYMENT(paid_status);
CREATE INDEX idx_review_book ON REVIEW(book_id);

-- ============================================================================
-- 9. RESERVATION TABLE (Smart Waitlist & Hold System)
-- Supports FCFS waitlist queuing, 48-hour pickup holds, and duplicate prevention.
-- ============================================================================
CREATE TABLE RESERVATION (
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
