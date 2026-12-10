-- Add password_hash and failed_login_attempts to owner_users for mobile + password authentication

ALTER TABLE owner_users
    ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255) NULL;

ALTER TABLE owner_users
    ADD COLUMN IF NOT EXISTS failed_login_attempts INT NOT NULL DEFAULT 0;
