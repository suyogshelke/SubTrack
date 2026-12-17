-- V5: Subscription Discovery Directory & Optional User Phone Support

ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_number VARCHAR(32);
CREATE INDEX IF NOT EXISTS idx_users_phone_number ON users (phone_number);

CREATE TABLE discovered_subscriptions (
    id UUID PRIMARY KEY,
    lookup_type VARCHAR(16) NOT NULL,
    lookup_value VARCHAR(190) NOT NULL,
    service_name VARCHAR(120) NOT NULL,
    provider_name VARCHAR(100) NOT NULL,
    category_slug VARCHAR(60) NOT NULL,
    capability_group VARCHAR(50) NOT NULL,
    amount NUMERIC(19, 4) NOT NULL CHECK (amount >= 0),
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    billing_frequency VARCHAR(30) NOT NULL,
    next_billing_date DATE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    payment_method_label VARCHAR(80) NOT NULL,
    source_label VARCHAR(80) NOT NULL,
    target_scope VARCHAR(20) NOT NULL DEFAULT 'PERSONAL',
    suggested_seats INT NOT NULL DEFAULT 1,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_discovered_lookup ON discovered_subscriptions (lookup_type, lookup_value);

-- Seed verified directory templates for demo & reference identifiers
INSERT INTO discovered_subscriptions (
    id, lookup_type, lookup_value, service_name, provider_name, category_slug, capability_group,
    amount, currency, billing_frequency, next_billing_date, status, payment_method_label,
    source_label, target_scope, suggested_seats, notes, created_at
) VALUES
    ('70000000-0000-0000-0000-000000000001', 'EMAIL', 'demo@subtrack.io', 'Apple One Individual', 'Apple', 'cat-music', 'MUSIC_STREAMING', 195.0000, 'INR', 'MONTHLY', '2027-01-12', 'ACTIVE', 'Apple Pay UPI', 'Email Receipt Match', 'PERSONAL', 1, 'Discovered via registered email directory', CURRENT_TIMESTAMP),
    ('70000000-0000-0000-0000-000000000002', 'EMAIL', 'demo@subtrack.io', 'LinkedIn Premium Career', 'LinkedIn', 'cat-productivity', 'PRODUCTIVITY_SUITE', 1650.0000, 'INR', 'MONTHLY', '2027-01-18', 'ACTIVE', 'HDFC ••4219', 'Email Receipt Match', 'PERSONAL', 1, 'Career Pro membership linked to demo@subtrack.io', CURRENT_TIMESTAMP),
    ('70000000-0000-0000-0000-000000000003', 'EMAIL', 'demo@subtrack.io', 'Linear Plus Team', 'Linear', 'cat-developer', 'DEV_PLATFORM', 10.0000, 'USD', 'MONTHLY', '2027-01-22', 'ACTIVE', 'Corp Visa ••9104', 'Corporate SSO Match', 'BUSINESS', 12, 'Engineering issue tracker workspace', CURRENT_TIMESTAMP),
    ('70000000-0000-0000-0000-000000000004', 'MOBILE', '+919876543210', 'JioFiber OTT Bundle', 'Reliance Jio', 'cat-entertainment', 'VIDEO_STREAMING', 999.0000, 'INR', 'MONTHLY', '2027-01-08', 'ACTIVE', 'Jio AutoPay UPI', 'Telecom & UPI Mandate', 'PERSONAL', 1, 'Fiber broadband + multi-OTT plan linked to mobile', CURRENT_TIMESTAMP),
    ('70000000-0000-0000-0000-000000000005', 'MOBILE', '+919876543210', 'Disney+ Hotstar Super', 'Hotstar', 'cat-entertainment', 'VIDEO_STREAMING', 899.0000, 'INR', 'YEARLY', '2027-03-14', 'ACTIVE', 'PhonePe AutoPay', 'UPI AutoPay Registry', 'PERSONAL', 1, 'Annual streaming plan registered to mobile number', CURRENT_TIMESTAMP),
    ('70000000-0000-0000-0000-000000000006', 'MOBILE', '+919876543210', 'Spotify Premium Duo', 'Spotify', 'cat-music', 'MUSIC_STREAMING', 149.0000, 'INR', 'MONTHLY', '2027-01-16', 'ACTIVE', 'GPay AutoPay', 'UPI AutoPay Registry', 'PERSONAL', 1, 'Recurring music plan linked to mobile mandate', CURRENT_TIMESTAMP),
    ('70000000-0000-0000-0000-000000000007', 'MOBILE', '+919876543210', 'Google One 2 TB', 'Google', 'cat-cloud', 'CLOUD_STORAGE', 650.0000, 'INR', 'MONTHLY', '2027-01-21', 'ACTIVE', 'GPay AutoPay', 'Carrier & Play Billing', 'PERSONAL', 1, 'Cloud storage backup tied to registered mobile', CURRENT_TIMESTAMP),
    ('70000000-0000-0000-0000-000000000008', 'EMAIL', 'ops@acme-fintech.in', 'Microsoft 365 Business Standard', 'Microsoft', 'cat-productivity', 'PRODUCTIVITY_SUITE', 660.0000, 'INR', 'MONTHLY', '2027-01-25', 'ACTIVE', 'Corporate Visa ••9104', 'Corporate SSO Directory', 'BUSINESS', 25, 'Active organization productivity seats', CURRENT_TIMESTAMP),
    ('70000000-0000-0000-0000-000000000009', 'EMAIL', 'ops@acme-fintech.in', 'Slack Business+', 'Slack', 'cat-productivity', 'TEAM_CHAT', 12.5000, 'USD', 'MONTHLY', '2027-01-19', 'ACTIVE', 'Corporate Visa ••9104', 'Corporate SSO Directory', 'BUSINESS', 30, 'Team messaging workspace seats', CURRENT_TIMESTAMP),
    ('70000000-0000-0000-0000-000000000010', 'EMAIL', 'ops@acme-fintech.in', 'Figma Professional', 'Figma', 'cat-design', 'DESIGN_SUITE', 15.0000, 'USD', 'MONTHLY', '2027-01-27', 'ACTIVE', 'Corporate Visa ••9104', 'Corporate SSO Directory', 'BUSINESS', 12, 'Design editor licenses', CURRENT_TIMESTAMP);

