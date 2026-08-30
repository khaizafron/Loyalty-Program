-- Migration 002: Registration with email OR phone number
-- Assessment PDF §3.1: "Users can register using an email address or phone number."
--
-- Email becomes optional so accounts can be identified by phone number alone.
-- Existing rows all have emails, so this is backward compatible.
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;

-- Phone numbers must be unique when provided. The partial unique index ignores
-- NULLs, so any number of email-only accounts (phone IS NULL) remain allowed.
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_unique ON users(phone) WHERE phone IS NOT NULL;
