-- =============================================================================
-- Migration: 003_users_auth.sql
-- Milestone 1: Authentication & Role-Based Access Control (RBAC)
-- Adds password_hash column and sets default role to 'student' on users table.
-- =============================================================================

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS password_hash TEXT;

ALTER TABLE users
    ALTER COLUMN role SET DEFAULT 'student';
