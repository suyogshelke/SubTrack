-- V6: Replace synthetic discovery catalog with real account-linked discovery columns

DELETE FROM discovered_subscriptions;

ALTER TABLE discovered_subscriptions ADD COLUMN IF NOT EXISTS owner_user_id UUID;
CREATE INDEX IF NOT EXISTS idx_discovered_owner_lookup
    ON discovered_subscriptions (owner_user_id, lookup_type, lookup_value);

ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS linked_email VARCHAR(190);
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS linked_phone VARCHAR(32);
CREATE INDEX IF NOT EXISTS idx_subscriptions_linked_email ON subscriptions (user_id, linked_email);
CREATE INDEX IF NOT EXISTS idx_subscriptions_linked_phone ON subscriptions (user_id, linked_phone);

