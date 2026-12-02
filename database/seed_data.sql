-- ============================================================================
-- SMART LIBRARY MANAGEMENT SYSTEM - SEED DATA (MySQL 8.0)
-- 8 Categories, 18 Authors, 38 Books, 16 Members, Loans, Fines, Reviews & Reservations
-- Passwords for all seeded members are 'password123' (bcrypt hashed)
-- ============================================================================

USE smart_library_db;

-- Drop loan triggers before re-seeding so pre-calculated available_copies are not decremented twice
DROP TRIGGER IF EXISTS trg_after_loan_insert_decrement_copies;
DROP TRIGGER IF EXISTS trg_after_loan_update_increment_copies;
DROP TRIGGER IF EXISTS trg_after_loan_update_calculate_fine;

-- Make seed script re-runnable: reset all tables cleanly before inserting
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE RESERVATION;
TRUNCATE TABLE FINE_PAYMENT;
TRUNCATE TABLE REVIEW;
TRUNCATE TABLE LOAN;
TRUNCATE TABLE BOOK_AUTHOR;
TRUNCATE TABLE BOOK;
TRUNCATE TABLE AUTHOR;
TRUNCATE TABLE CATEGORY;
TRUNCATE TABLE MEMBER;
SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 1. SEED CATEGORIES (8 Categories)
-- ----------------------------------------------------------------------------
INSERT INTO CATEGORY (category_id, category_name, description) VALUES
(1, 'Computer Science & AI', 'Foundations of artificial intelligence, machine learning, and computational theory'),
(2, 'Database Systems', 'Relational, NoSQL, distributed databases, transaction management, and storage internals'),
(3, 'Software Engineering', 'System architecture, design patterns, clean code, agile methodologies, and testing'),
(4, 'Algorithms & Data Structures', 'Algorithmic complexity, data structures, graph theory, and optimization techniques'),
(5, 'Computer Networks & Security', 'Networking protocols, distributed consensus, cryptography, and cyber defense'),
(6, 'Operating Systems', 'Kernel internals, virtualization, concurrency, memory management, and file systems'),
(7, 'Web Development & Cloud', 'Full-stack engineering, microservices, cloud platforms, REST APIs, and DevOps'),
(8, 'Data Science & Mathematics', 'Linear algebra, probability, inferential statistics, data visualization, and analytics');

-- ----------------------------------------------------------------------------
-- 2. SEED AUTHORS (14 Authors)
-- ----------------------------------------------------------------------------
INSERT INTO AUTHOR (author_id, author_name, nationality) VALUES
(1, 'Martin Kleppmann', 'British'),
(2, 'Andrew Ng', 'American'),
(3, 'Ian Goodfellow', 'American'),
(4, 'Yoshua Bengio', 'Canadian'),
(5, 'Stuart Russell', 'British'),
(6, 'Peter Norvig', 'American'),
(7, 'Thomas H. Cormen', 'American'),
(8, 'Charles E. Leiserson', 'American'),
(9, 'Robert C. Martin', 'American'),
(10, 'Abraham Silberschatz', 'American'),
(11, 'Henry F. Korth', 'American'),
(12, 'Andrew S. Tanenbaum', 'Dutch-American'),
(13, 'Gene Kim', 'American'),
(14, 'Alex Xu', 'American'),
(15, 'Eric Evans', 'American'),
(16, 'Sam Newman', 'British'),
(17, 'Kelsey Hightower', 'American'),
(18, 'Sebastian Raschka', 'German-American');

-- ----------------------------------------------------------------------------
-- 3. SEED BOOKS (32 Technical Books)
-- total_copies and available_copies initialized
-- ----------------------------------------------------------------------------
INSERT INTO BOOK (book_id, title, isbn, publisher, category_id, total_copies, available_copies) VALUES
-- Database Systems
(1, 'Designing Data-Intensive Applications', '978-1449373320', 'O Reilly Media', 2, 5, 4),
(2, 'Database System Concepts (7th Edition)', '978-0078022159', 'McGraw-Hill Education', 2, 4, 4),
(3, 'Readings in Database Systems (Red Book)', '978-0262693141', 'MIT Press', 2, 3, 3),
(4, 'Database Internals: A Deep Dive into Distributed Systems', '978-1492040347', 'O Reilly Media', 2, 4, 3),

-- Computer Science & AI
(5, 'Artificial Intelligence: A Modern Approach (4th Edition)', '978-0134610993', 'Pearson', 1, 5, 4),
(6, 'Deep Learning (Adaptive Computation and Machine Learning)', '978-0262035613', 'MIT Press', 1, 4, 2),
(7, 'Machine Learning Yearning', '978-0999999011', 'DeepLearning.AI', 1, 6, 6),
(8, 'Pattern Recognition and Machine Learning', '978-0387310732', 'Springer', 1, 3, 3),
(9, 'Reinforcement Learning: An Introduction', '978-0262039246', 'MIT Press', 1, 3, 3),
(10, 'Hands-On Machine Learning with Scikit-Learn, Keras, and TensorFlow', '978-1098125974', 'O Reilly Media', 1, 5, 4),

-- Algorithms & Data Structures
(11, 'Introduction to Algorithms (CLRS 4th Edition)', '978-0262046305', 'MIT Press', 4, 6, 5),
(12, 'Algorithms (4th Edition)', '978-0321573513', 'Addison-Wesley', 4, 4, 3),
(13, 'Grokking Algorithms', '978-1617292231', 'Manning Publications', 4, 5, 5),
(14, 'Competitive Programming 4', '978-0999999028', 'Lulu Press', 4, 3, 3),

-- Software Engineering & System Architecture
(15, 'Clean Code: A Handbook of Agile Software Craftsmanship', '978-0132350884', 'Prentice Hall', 3, 6, 6),
(16, 'The Clean Coder: A Code of Conduct for Professional Programmers', '978-0137081073', 'Prentice Hall', 3, 4, 4),
(17, 'System Design Interview – An Insider Guide (Volume 1)', '979-8664653403', 'Independently Published', 3, 5, 4),
(18, 'System Design Interview – An Insider Guide (Volume 2)', '979-8985460704', 'ByteByteGo', 3, 4, 4),
(19, 'Building Microservices (2nd Edition)', '978-1492034025', 'O Reilly Media', 3, 4, 0),
(20, 'The Phoenix Project', '978-1942788294', 'IT Revolution Press', 3, 4, 3),

-- Computer Networks & Security
(21, 'Computer Networks (5th Edition)', '978-0132126953', 'Pearson', 5, 5, 4),
(22, 'Computer Networking: A Top-Down Approach (8th Edition)', '978-0136681557', 'Pearson', 5, 5, 5),
(23, 'Applied Cryptography: Protocols, Algorithms, and Source Code in C', '978-1119096726', 'Wiley', 5, 3, 3),
(24, 'Practical Malware Analysis', '978-1593272906', 'No Starch Press', 5, 3, 0),

-- Operating Systems
(25, 'Operating System Concepts (10th Edition)', '978-1119800361', 'Wiley', 6, 5, 4),
(26, 'Modern Operating Systems (4th Edition)', '978-0133591620', 'Pearson', 6, 4, 3),
(27, 'Operating Systems: Three Easy Pieces', '978-1985086593', 'Arpaci-Dusseau Books', 6, 4, 4),
(28, 'Linux Kernel Development (3rd Edition)', '978-0672329463', 'Addison-Wesley', 6, 3, 3),

-- Web Development & Cloud
(29, 'Designing Distributed Systems', '978-1491983645', 'O Reilly Media', 7, 4, 4),
(30, 'Cloud Native Patterns: Designing change-tolerant software', '978-1617294297', 'Manning Publications', 7, 3, 0),

-- Data Science & Mathematics
(31, 'Python for Data Analysis (3rd Edition)', '978-1098104030', 'O Reilly Media', 8, 5, 4),
(32, 'Mathematics for Machine Learning', '978-1108455145', 'Cambridge University Press', 8, 4, 4),
(33, 'Domain-Driven Design: Tackling Complexity in the Heart of Software', '978-0321125217', 'Addison-Wesley', 3, 4, 3),
(34, 'Kubernetes: Up and Running (3rd Edition)', '978-1098110208', 'O Reilly Media', 7, 5, 4),
(35, 'Build a Large Language Model (From Scratch)', '978-1633437166', 'Manning Publications', 1, 4, 4),
(36, 'SQL Performance Explained', '978-3950307825', 'Markus Winand', 2, 3, 3),
(37, 'Designing Secure Software', '978-1718501928', 'No Starch Press', 5, 3, 3),
(38, 'Data Engineering with Python', '978-1839214189', 'Packt Publishing', 8, 4, 4);

-- ----------------------------------------------------------------------------
-- 4. SEED BOOK_AUTHOR (Mappings for M:N Relationship)
-- Demonstrates multi-author textbooks and single-author works
-- ----------------------------------------------------------------------------
INSERT INTO BOOK_AUTHOR (book_id, author_id, author_order) VALUES
(1, 1, 1),   -- Designing Data-Intensive Applications -> Martin Kleppmann
(2, 10, 1),  -- Database System Concepts -> Abraham Silberschatz
(2, 11, 2),  -- Database System Concepts -> Henry F. Korth
(3, 1, 1),   -- Readings in Database Systems
(4, 1, 1),   -- Database Internals
(5, 5, 1),   -- AI: A Modern Approach -> Stuart Russell
(5, 6, 2),   -- AI: A Modern Approach -> Peter Norvig
(6, 3, 1),   -- Deep Learning -> Ian Goodfellow
(6, 4, 2),   -- Deep Learning -> Yoshua Bengio
(7, 2, 1),   -- Machine Learning Yearning -> Andrew Ng
(8, 2, 1),   -- Pattern Recognition
(9, 5, 1),   -- Reinforcement Learning
(10, 2, 1),  -- Hands-On ML
(11, 7, 1),  -- CLRS -> Thomas H. Cormen
(11, 8, 2),  -- CLRS -> Charles E. Leiserson
(12, 7, 1),  -- Algorithms 4th Ed
(13, 7, 1),  -- Grokking Algorithms
(14, 8, 1),  -- Competitive Programming 4
(15, 9, 1),  -- Clean Code -> Robert C. Martin
(16, 9, 1),  -- Clean Coder -> Robert C. Martin
(17, 14, 1), -- System Design Interview Vol 1 -> Alex Xu
(18, 14, 1), -- System Design Interview Vol 2 -> Alex Xu
(19, 14, 1), -- Building Microservices
(20, 13, 1), -- The Phoenix Project -> Gene Kim
(21, 12, 1), -- Computer Networks -> Andrew S. Tanenbaum
(22, 12, 1), -- Computer Networking: Top Down
(23, 12, 1), -- Applied Cryptography
(24, 12, 1), -- Practical Malware Analysis
(25, 10, 1), -- Operating System Concepts -> Abraham Silberschatz
(26, 12, 1), -- Modern Operating Systems -> Andrew S. Tanenbaum
(27, 10, 1), -- OSTEP
(28, 12, 1), -- Linux Kernel Development
(29, 1, 1),  -- Designing Distributed Systems
(30, 13, 1), -- Cloud Native Patterns
(31, 2, 1),  -- Python for Data Analysis
(32, 3, 1),  -- Mathematics for Machine Learning
(33, 15, 1), -- Domain-Driven Design -> Eric Evans
(34, 17, 1), -- Kubernetes: Up and Running -> Kelsey Hightower
(35, 18, 1), -- Build a Large Language Model -> Sebastian Raschka
(36, 1, 1),  -- SQL Performance Explained
(37, 16, 1), -- Designing Secure Software
(38, 2, 1);  -- Data Engineering with Python

-- ----------------------------------------------------------------------------
-- 5. SEED MEMBERS (12 Members: 1 Admin, 2 Librarians, 9 Students/Members)
-- Passwords: All are 'password123' hashed with passlib/bcrypt
-- ----------------------------------------------------------------------------
INSERT INTO MEMBER (member_id, name, email, phone_number, password_hash, role, join_date) VALUES
(1, 'System Administrator', 'admin@library.edu', '+1-555-0100', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'admin', '2023-01-10'),
(2, 'Sarah Librarian', 'sarah.librarian@library.edu', '+1-555-0101', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'librarian', '2023-01-15'),
(3, 'David Books', 'david.librarian@library.edu', '+1-555-0102', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'librarian', '2023-02-01'),
(4, 'Aarav Sharma', 'aarav.sharma@student.edu', '+1-555-0201', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'member', '2023-08-20'),
(5, 'Diya Patel', 'diya.patel@student.edu', '+1-555-0202', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'member', '2023-08-22'),
(6, 'Rohan Verma', 'rohan.verma@student.edu', '+1-555-0203', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'member', '2023-09-01'),
(7, 'Ananya Iyer', 'ananya.iyer@student.edu', '+1-555-0204', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'member', '2023-09-05'),
(8, 'Kabir Mehta', 'kabir.mehta@student.edu', '+1-555-0205', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'member', '2023-09-10'),
(9, 'Ishaan Gupta', 'ishaan.gupta@student.edu', '+1-555-0206', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'member', '2023-09-15'),
(10, 'Meera Nair', 'meera.nair@student.edu', '+1-555-0207', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'member', '2023-10-01'),
(11, 'Siddharth Rao', 'siddharth.rao@student.edu', '+1-555-0208', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'member', '2023-10-05'),
(12, 'Pooja Reddy', 'pooja.reddy@student.edu', '+1-555-0209', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'member', '2023-10-10'),
(13, 'Neha Kulkarni', 'neha.kulkarni@student.edu', '+1-555-0210', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'member', '2024-01-12'),
(14, 'Vikram Joshi', 'vikram.joshi@student.edu', '+1-555-0211', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'member', '2024-02-04'),
(15, 'Tanvi Desai', 'tanvi.desai@student.edu', '+1-555-0212', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'member', '2024-03-18'),
(16, 'Aditya Malhotra', 'aditya.malhotra@student.edu', '+1-555-0213', '$2b$12$wz82Cc6tNoxmPXUr7AZhIeUz.JTeM51imWs/bYkQUgTXsdgpRKATu', 'member', '2024-04-09');

-- ----------------------------------------------------------------------------
-- 6. SEED LOANS (Active, Overdue, and Returned Loans)
-- ----------------------------------------------------------------------------
INSERT INTO LOAN (loan_id, member_id, book_id, issue_date, due_date, return_date, status) VALUES
-- Returned on time
(1, 4, 1, '2026-09-01', '2026-09-15', '2026-09-14', 'returned'),
(2, 5, 5, '2026-09-05', '2026-09-19', '2026-09-18', 'returned'),
(3, 6, 11, '2026-09-10', '2026-09-24', '2026-09-24', 'returned'),

-- Returned late (Incurred fine)
(4, 7, 2, '2026-09-01', '2026-09-15', '2026-09-20', 'returned'), -- 5 days late: Rs 10 fine
(5, 8, 15, '2026-09-10', '2026-09-24', '2026-10-01', 'returned'), -- 7 days late: Rs 14 fine

-- Currently Overdue (Pending return)
(6, 4, 6, '2026-10-01', '2026-10-15', NULL, 'overdue'),
(7, 9, 11, '2026-10-05', '2026-10-19', NULL, 'overdue'),
(8, 10, 20, '2026-10-10', '2026-10-24', NULL, 'overdue'),

-- Currently Active (Issued, not yet due)
(9, 5, 1, '2026-11-15', '2026-11-29', NULL, 'issued'),
(10, 6, 4, '2026-11-16', '2026-11-30', NULL, 'issued'),
(11, 7, 5, '2026-11-17', '2026-12-01', NULL, 'issued'),
(12, 11, 6, '2026-11-18', '2026-12-02', NULL, 'issued'),
(13, 12, 10, '2026-11-19', '2026-12-03', NULL, 'issued'),
(14, 8, 17, '2026-11-20', '2026-12-04', NULL, 'issued'),
(15, 9, 21, '2026-11-21', '2026-12-05', NULL, 'issued'),
(16, 10, 25, '2026-11-22', '2026-12-06', NULL, 'issued'),
(17, 11, 31, '2026-11-22', '2026-12-06', NULL, 'issued'),
(18, 14, 30, '2026-11-23', '2026-12-07', NULL, 'issued'),
(19, 7, 30, '2026-11-24', '2026-12-08', NULL, 'issued'),
(20, 15, 30, '2026-11-25', '2026-12-09', NULL, 'issued'),
-- Returned late (Incurred fine)
(21, 13, 33, '2026-09-12', '2026-09-26', '2026-10-02', 'returned'), -- 6 days late: Rs 12 fine
(22, 14, 34, '2026-09-15', '2026-09-29', '2026-10-03', 'returned'), -- 4 days late: Rs 8 fine
-- Book 19 (total 4): 3 active loans + 1 ready reservation hold = 0 available
(23, 13, 19, '2026-11-18', '2026-12-02', NULL, 'issued'),
(24, 14, 19, '2026-11-19', '2026-12-03', NULL, 'issued'),
(25, 15, 19, '2026-11-20', '2026-12-04', NULL, 'issued'),
-- Book 24 (total 3): 3 active loans = 0 available
(26, 16, 24, '2026-11-21', '2026-12-05', NULL, 'issued'),
(27, 9, 24, '2026-11-22', '2026-12-06', NULL, 'issued'),
(28, 14, 24, '2026-11-23', '2026-12-07', NULL, 'issued'),
-- Additional active & overdue loans
(29, 15, 12, '2026-10-12', '2026-10-26', NULL, 'overdue'),
(30, 16, 26, '2026-11-24', '2026-12-08', NULL, 'issued'),
(31, 16, 33, '2026-11-25', '2026-12-09', NULL, 'issued'),
(32, 13, 34, '2026-11-25', '2026-12-09', NULL, 'issued');

-- ----------------------------------------------------------------------------
-- 7. SEED FINE_PAYMENT
-- Only returned overdue loans incur fines (consistent with return trigger)
-- ----------------------------------------------------------------------------
INSERT INTO FINE_PAYMENT (payment_id, loan_id, amount, paid_status, payment_date) VALUES
(1, 4, 10.00, 'paid', '2026-09-20'),
(2, 5, 14.00, 'pending', NULL),
(3, 21, 12.00, 'paid', '2026-10-02'),
(4, 22, 8.00, 'pending', NULL);

-- ----------------------------------------------------------------------------
-- 8. SEED REVIEWS (22 Relational Ratings 1-5)
-- Full text review & varied sentiment scores are linked in MongoDB reviews_text
-- ----------------------------------------------------------------------------
INSERT INTO REVIEW (review_id, member_id, book_id, rating, review_date) VALUES
(1, 4, 1, 5, '2026-09-15'),
(2, 5, 5, 5, '2026-09-20'),
(3, 6, 11, 4, '2026-09-25'),
(4, 7, 2, 4, '2026-09-21'),
(5, 8, 15, 5, '2026-10-02'),
(6, 9, 17, 5, '2026-10-15'),
(7, 10, 10, 4, '2026-10-20'),
(8, 11, 6, 3, '2026-11-01'),
(9, 12, 13, 5, '2026-11-10'),
(10, 4, 4, 5, '2026-11-12'),
(11, 5, 1, 5, '2026-11-13'),
(12, 6, 3, 2, '2026-11-14'),
(13, 7, 8, 2, '2026-11-15'),
(14, 8, 14, 1, '2026-11-16'),
(15, 9, 21, 3, '2026-11-17'),
(16, 10, 25, 4, '2026-11-18'),
(17, 11, 27, 5, '2026-11-19'),
(18, 12, 23, 2, '2026-11-20'),
(19, 4, 31, 5, '2026-11-21'),
(20, 5, 32, 3, '2026-11-22'),
(21, 6, 16, 2, '2026-11-23'),
(22, 7, 19, 4, '2026-11-24'),
(23, 13, 33, 5, '2026-11-24'),
(24, 14, 34, 5, '2026-11-25'),
(25, 15, 35, 5, '2026-11-25'),
(26, 16, 36, 4, '2026-11-26'),
(27, 4, 37, 4, '2026-11-26'),
(28, 13, 38, 4, '2026-11-26');

-- ----------------------------------------------------------------------------
-- 9. SEED RESERVATIONS (Smart Waitlist & History)
-- Book 30 has 0 available copies (3 active loans), so members 4 and 11 are queued.
-- Historical fulfilled, expired, and cancelled rows demonstrate lifecycle stats.
-- ----------------------------------------------------------------------------
INSERT INTO RESERVATION (reservation_id, member_id, book_id, status, reserved_at, ready_at, expires_at, fulfilled_at, cancelled_at) VALUES
(1, 4, 30, 'waiting', '2026-11-25 10:00:00.000000', NULL, NULL, NULL, NULL),
(2, 11, 30, 'waiting', '2026-11-25 14:30:00.000000', NULL, NULL, NULL, NULL),
(3, 5, 1, 'fulfilled', '2026-11-10 09:00:00.000000', '2026-11-12 11:00:00.000000', '2026-11-14 11:00:00.000000', '2026-11-15 10:15:00.000000', NULL),
(4, 10, 5, 'expired', '2026-11-01 08:30:00.000000', '2026-11-03 10:00:00.000000', '2026-11-05 10:00:00.000000', NULL, NULL),
(5, 9, 17, 'cancelled', '2026-11-18 16:00:00.000000', NULL, NULL, NULL, '2026-11-19 09:20:00.000000'),
(6, 16, 19, 'ready', DATE_SUB(NOW(6), INTERVAL 6 HOUR), DATE_SUB(NOW(6), INTERVAL 2 HOUR), DATE_ADD(NOW(6), INTERVAL 46 HOUR), NULL, NULL),
(7, 10, 24, 'waiting', '2026-11-25 11:00:00.000000', NULL, NULL, NULL, NULL),
(8, 13, 24, 'waiting', '2026-11-25 15:15:00.000000', NULL, NULL, NULL, NULL),
(9, 15, 24, 'waiting', '2026-11-26 09:45:00.000000', NULL, NULL, NULL, NULL),
(10, 6, 2, 'fulfilled', '2026-11-05 10:00:00.000000', '2026-11-07 12:00:00.000000', '2026-11-09 12:00:00.000000', '2026-11-08 16:30:00.000000', NULL),
(11, 7, 11, 'fulfilled', '2026-11-08 14:00:00.000000', '2026-11-10 09:00:00.000000', '2026-11-12 09:00:00.000000', '2026-11-11 11:20:00.000000', NULL),
(12, 12, 6, 'expired', '2026-10-20 09:00:00.000000', '2026-10-22 10:00:00.000000', '2026-10-24 10:00:00.000000', NULL, NULL);
