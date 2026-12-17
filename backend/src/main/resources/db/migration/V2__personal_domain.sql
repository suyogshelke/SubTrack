-- V2: Categories, Personal Subscriptions, Price History, Payments, Notifications

CREATE TABLE categories (
    id UUID PRIMARY KEY,
    slug VARCHAR(60) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL,
    color VARCHAR(16) NOT NULL,
    capability_group VARCHAR(50) NOT NULL
);

CREATE TABLE subscriptions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES categories(id),
    capability_group VARCHAR(50) NOT NULL,
    subscription_name VARCHAR(120) NOT NULL,
    provider_name VARCHAR(100) NOT NULL,
    amount NUMERIC(19, 4) NOT NULL CHECK (amount >= 0),
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    billing_frequency VARCHAR(30) NOT NULL,
    custom_interval_days INT,
    start_date DATE NOT NULL,
    next_billing_date DATE NOT NULL,
    payment_method_label VARCHAR(80) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    reminder_days_before INT NOT NULL DEFAULT 3,
    notes TEXT,
    logo_color VARCHAR(16) NOT NULL DEFAULT '#9B8CFF',
    logo_badge VARCHAR(8) NOT NULL DEFAULT 'SB',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE subscription_price_history (
    id UUID PRIMARY KEY,
    subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
    previous_amount NUMERIC(19, 4) NOT NULL,
    new_amount NUMERIC(19, 4) NOT NULL,
    currency CHAR(3) NOT NULL,
    changed_at TIMESTAMP WITH TIME ZONE NOT NULL,
    source VARCHAR(40) NOT NULL
);

CREATE TABLE payments (
    id UUID PRIMARY KEY,
    subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subscription_name VARCHAR(120) NOT NULL,
    amount NUMERIC(19, 4) NOT NULL CHECK (amount >= 0),
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    payment_date DATE NOT NULL,
    payment_status VARCHAR(30) NOT NULL DEFAULT 'PAID',
    payment_reference VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE notifications (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID,
    scope VARCHAR(20) NOT NULL DEFAULT 'PERSONAL',
    notification_type VARCHAR(50) NOT NULL,
    title VARCHAR(160) NOT NULL,
    message TEXT NOT NULL,
    idempotency_key VARCHAR(160) UNIQUE,
    read_status BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_subscriptions_user_status_next ON subscriptions (user_id, status, next_billing_date);
CREATE INDEX idx_payments_user_date ON payments (user_id, payment_date DESC);
CREATE INDEX idx_notifications_user_unread ON notifications (user_id, read_status, created_at DESC);

-- Seed Default Categories
INSERT INTO categories (id, slug, name, color, capability_group) VALUES
    ('30000000-0000-0000-0000-000000000001', 'cat-entertainment', 'Entertainment', '#9B8CFF', 'VIDEO_STREAMING'),
    ('30000000-0000-0000-0000-000000000002', 'cat-music', 'Music & Audio', '#39D98A', 'MUSIC_STREAMING'),
    ('30000000-0000-0000-0000-000000000003', 'cat-cloud', 'Cloud Storage', '#55D6BE', 'CLOUD_STORAGE'),
    ('30000000-0000-0000-0000-000000000004', 'cat-design', 'Design & Creative', '#FFB86B', 'DESIGN_SUITE'),
    ('30000000-0000-0000-0000-000000000005', 'cat-developer', 'Developer Tools', '#38BDF8', 'DEV_PLATFORM'),
    ('30000000-0000-0000-0000-000000000006', 'cat-ai', 'AI & Copilots', '#B7A5FF', 'AI_COPILOT'),
    ('30000000-0000-0000-0000-000000000007', 'cat-productivity', 'Productivity', '#F472B6', 'PRODUCTIVITY_SUITE'),
    ('30000000-0000-0000-0000-000000000008', 'cat-fitness', 'Health & Fitness', '#FB7185', 'FITNESS_WELLNESS');

