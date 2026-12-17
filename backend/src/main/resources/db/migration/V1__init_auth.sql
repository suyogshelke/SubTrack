-- V1: Authentication, RBAC Roles, Refresh Tokens, User Preferences & Monetization Plans

CREATE TABLE users (
    id UUID PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    account_status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    default_currency CHAR(3) NOT NULL DEFAULT 'INR',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE roles (
    id UUID PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE user_roles (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    family_id UUID NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE user_preferences (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    theme_mode VARCHAR(16) NOT NULL DEFAULT 'dark',
    accent_color VARCHAR(16) NOT NULL DEFAULT '#9B8CFF',
    density VARCHAR(20) NOT NULL DEFAULT 'comfortable',
    animation_intensity VARCHAR(20) NOT NULL DEFAULT 'full',
    sidebar_collapsed BOOLEAN NOT NULL DEFAULT FALSE,
    display_currency CHAR(3) NOT NULL DEFAULT 'INR',
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE subscription_plans (
    id UUID PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL,
    monthly_price NUMERIC(19, 4) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    max_subscriptions INT,
    includes_ai BOOLEAN NOT NULL DEFAULT FALSE,
    includes_business BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE billing_subscriptions (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    plan_id UUID NOT NULL REFERENCES subscription_plans(id),
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    started_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens (user_id);

-- Seed Roles & Monetization Plans
INSERT INTO roles (id, name) VALUES
    ('10000000-0000-0000-0000-000000000001', 'ROLE_USER'),
    ('10000000-0000-0000-0000-000000000002', 'ROLE_ADMIN');

INSERT INTO subscription_plans (id, code, name, monthly_price, currency, max_subscriptions, includes_ai, includes_business) VALUES
    ('20000000-0000-0000-0000-000000000001', 'FREE', 'Free', 0.0000, 'INR', 5, FALSE, FALSE),
    ('20000000-0000-0000-0000-000000000002', 'PERSONAL_PRO', 'Personal Pro', 149.0000, 'INR', NULL, TRUE, FALSE),
    ('20000000-0000-0000-0000-000000000003', 'BUSINESS_STARTER', 'Business Starter', 999.0000, 'INR', NULL, TRUE, TRUE),
    ('20000000-0000-0000-0000-000000000004', 'BUSINESS_GROWTH', 'Business Growth', 2999.0000, 'INR', NULL, TRUE, TRUE);

