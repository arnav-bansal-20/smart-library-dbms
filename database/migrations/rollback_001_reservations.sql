-- ============================================================================
-- ROLLBACK 001: REMOVE RESERVATION TABLE
-- Safely reverts migration 001 without touching existing tables.
-- ============================================================================

USE smart_library_db;

DROP PROCEDURE IF EXISTS expire_book_reservations;
DROP TABLE IF EXISTS RESERVATION;
