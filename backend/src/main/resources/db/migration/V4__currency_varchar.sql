-- V4: Align ISO 4217 currency columns to VARCHAR(3) for Hibernate 6 schema validation on PostgreSQL

ALTER TABLE users ALTER COLUMN default_currency SET DATA TYPE VARCHAR(3);
ALTER TABLE user_preferences ALTER COLUMN display_currency SET DATA TYPE VARCHAR(3);
ALTER TABLE subscription_plans ALTER COLUMN currency SET DATA TYPE VARCHAR(3);
ALTER TABLE subscriptions ALTER COLUMN currency SET DATA TYPE VARCHAR(3);
ALTER TABLE subscription_price_history ALTER COLUMN currency SET DATA TYPE VARCHAR(3);
ALTER TABLE payments ALTER COLUMN currency SET DATA TYPE VARCHAR(3);
ALTER TABLE organizations ALTER COLUMN default_currency SET DATA TYPE VARCHAR(3);
ALTER TABLE departments ALTER COLUMN currency SET DATA TYPE VARCHAR(3);
ALTER TABLE business_licenses ALTER COLUMN currency SET DATA TYPE VARCHAR(3);
ALTER TABLE contracts ALTER COLUMN currency SET DATA TYPE VARCHAR(3);

