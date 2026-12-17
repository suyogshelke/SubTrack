# 06 — Database Design & Entity-Relationship Diagram

## 1. Core Persistence Standards

1. **Primary Keys:** `UUID` (`gen_random_uuid()` / application-assigned UUIDv7) across every table to avoid enumerable resource IDs.
2. **Monetary Precision:** `NUMERIC(19, 4)` paired with `CHAR(3)` ISO 4217 `currency` code (`INR` default). Never `FLOAT` or `REAL`.
3. **Timestamps:** `TIMESTAMPTZ` stored in UTC (`created_at`, `updated_at` on mutable entities).
4. **Tenant Separation:** Personal resources scope strictly via `user_id`; business resources scope strictly via `organization_id` with composite foreign keys / service-layer membership verification.
5. **Migrations:** All DDL changes managed strictly through versioned Flyway migrations (`V1__init_auth.sql`, `V2__personal_subscriptions.sql`, `V3__business_saas.sql`, `V4__audit_ai_billing.sql`).

---

## 2. Complete PostgreSQL ER Diagram

```mermaid
erDiagram
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : assigned_to
    users ||--o{ refresh_tokens : owns
    users ||--o| user_preferences : configures
    users ||--o{ subscriptions : tracks
    users ||--o{ notifications : receives
    users ||--o{ ai_conversations : asks

    categories ||--o{ service_providers : groups
    categories ||--o{ subscriptions : classifies
    service_providers ||--o{ subscriptions : provides
    service_providers ||--o{ business_licenses : provides

    subscriptions ||--o{ payments : generates
    subscriptions ||--o{ subscription_price_history : logs

    ai_conversations ||--o{ ai_messages : contains

    users ||--o{ organizations : owns
    organizations ||--o{ departments : structures
    organizations ||--o{ organization_members : employs
    departments ||--o{ organization_members : groups
    users ||--o{ organization_members : joins

    organizations ||--o{ business_licenses : purchases
    business_licenses ||--o{ license_assignments : allocates
    organization_members ||--o{ license_assignments : holds

    organizations ||--o{ vendors : contracts_with
    vendors ||--o{ contracts : governs
    organizations ||--o{ contracts : signs
    organization_members ||--o{ contracts : owns_renewal

    organizations ||--o{ audit_logs : records
    users ||--o{ audit_logs : acts

    users ||--o{ billing_subscriptions : subscribes_to
    organizations ||--o{ billing_subscriptions : subscribes_to
    subscription_plans ||--o{ billing_subscriptions : defines
```

---

## 3. Normalized Schema Reference

### 3.1 Authentication, Preferences & Monetization
- **`users`**: `id (UUID PK)`, `full_name`, `email (UNIQUE)`, `password_hash`, `profile_image`, `account_status` (`ACTIVE|SUSPENDED|PENDING`), `default_currency CHAR(3) DEFAULT 'INR'`, `created_at`, `updated_at`.
- **`roles`** & **`user_roles`**: `ROLE_USER`, `ROLE_ADMIN`, `ROLE_SUPPORT`.
- **`refresh_tokens`**: `id (UUID PK)`, `user_id (FK)`, `token_hash (UNIQUE)`, `family_id (UUID)`, `expires_at`, `revoked_at`, `created_at`. (Enables refresh token rotation & reuse detection.)
- **`user_preferences`**: `user_id (PK, FK)`, `theme_mode` (`dark|light`), `accent_color VARCHAR(7)`, `density` (`compact|comfortable|spacious`), `animation_intensity` (`full|reduced|minimal`), `sidebar_collapsed BOOLEAN`, `default_currency CHAR(3)`.
- **`subscription_plans`** & **`billing_subscriptions`**: Tracks `FREE`, `PERSONAL_PRO`, `BUSINESS_STARTER`, `BUSINESS_GROWTH`, plan limits, billing cycle, and status.

### 3.2 Personal Subscription Domain
- **`categories`**: `id (UUID PK)`, `name`, `slug (UNIQUE)`, `icon`, `color`, `capability_group` (used for context-aware duplicate detection, e.g., `CLOUD_STORAGE`, `VIDEO_STREAMING`, `DESIGN_SUITE`).
- **`service_providers`**: `id (UUID PK)`, `name`, `logo_url`, `website_url`, `category_id (FK)`, `capability_tag`, `created_at`.
- **`subscriptions`**:
  - `id (UUID PK)`, `user_id (FK NOT NULL)`, `provider_id (FK NULL)`, `category_id (FK NOT NULL)`, `subscription_name`, `amount NUMERIC(19,4) NOT NULL CHECK (amount >= 0)`, `currency CHAR(3) NOT NULL DEFAULT 'INR'`, `billing_cycle` (`WEEKLY|MONTHLY|QUARTERLY|HALF_YEARLY|YEARLY|CUSTOM`), `custom_interval_days INT`, `start_date DATE NOT NULL`, `next_billing_date DATE NOT NULL`, `payment_method_label VARCHAR(80)`, `status` (`ACTIVE|PAUSED|CANCELLED|EXPIRED|TRIAL`), `reminder_enabled BOOLEAN DEFAULT TRUE`, `reminder_days_before INT DEFAULT 3`, `notes TEXT`, `created_at`, `updated_at`.
- **`subscription_price_history`**: `id (UUID PK)`, `subscription_id (FK)`, `previous_amount NUMERIC(19,4)`, `new_amount NUMERIC(19,4)`, `currency CHAR(3)`, `changed_at TIMESTAMPTZ`, `source` (`USER_EDIT|VERIFIED_INVOICE`).
- **`payments`**: `id (UUID PK)`, `subscription_id (FK)`, `user_id (FK)`, `amount NUMERIC(19,4)`, `currency CHAR(3)`, `payment_date DATE`, `payment_status` (`PAID|UPCOMING|FAILED|REFUNDED`), `payment_reference VARCHAR(120)`, `created_at`.
- **`notifications`**: `id (UUID PK)`, `user_id (FK)`, `organization_id (FK NULL)`, `title`, `message`, `notification_type` (`RENEWAL_REMINDER|TRIAL_EXPIRING|PRICE_INCREASE|DUPLICATE_DETECTED|LICENSE_IDLE|CONTRACT_APPROVAL`), `idempotency_key VARCHAR(160) UNIQUE`, `read_status BOOLEAN DEFAULT FALSE`, `created_at`.

### 3.3 Business SaaS Domain (Strictly `organization_id` Scoped)
- **`organizations`**: `id (UUID PK)`, `name`, `slug (UNIQUE)`, `owner_id (FK users)`, `company_email`, `industry`, `subscription_plan`, `default_currency CHAR(3) DEFAULT 'INR'`, `annual_saas_budget NUMERIC(19,4)`, `created_at`, `updated_at`.
- **`departments`**: `id (UUID PK)`, `organization_id (FK)`, `name`, `monthly_budget NUMERIC(19,4)`, `created_at`.
- **`organization_members`**: `id (UUID PK)`, `organization_id (FK)`, `user_id (FK NULL)`, `full_name`, `email`, `department_id (FK)`, `role` (`OWNER|ADMIN|FINANCE|MANAGER|MEMBER`), `invite_status` (`ACTIVE|INVITED|DEACTIVATED`), `joined_at`. (`UNIQUE (organization_id, email)`).
- **`business_licenses`**: `id (UUID PK)`, `organization_id (FK)`, `provider_id (FK NULL)`, `software_name`, `license_type` (`PER_SEAT|TEAM_FLAT|USAGE_TIER`), `total_licenses INT CHECK (total_licenses >= 0)`, `used_licenses INT CHECK (used_licenses >= 0 AND used_licenses <= total_licenses)`, `cost_per_license NUMERIC(19,4) NOT NULL`, `currency CHAR(3) DEFAULT 'INR'`, `billing_cycle`, `renewal_date DATE`, `status` (`ACTIVE|PENDING_RENEWAL|CANCELLED`), `created_at`, `updated_at`.
- **`license_assignments`**: `id (UUID PK)`, `organization_id (FK)`, `license_id (FK)`, `employee_id (FK organization_members)`, `assigned_at TIMESTAMPTZ`, `last_activity_at TIMESTAMPTZ`, `activity_source` (`SSO_SCIM|ADMIN_IMPORT|MANUAL`), `status` (`ACTIVE|DORMANT|REVOKED`).
- **`vendors`**: `id (UUID PK)`, `organization_id (FK)`, `vendor_name`, `contact_email`, `website`, `created_at`.
- **`contracts`**: `id (UUID PK)`, `organization_id (FK)`, `vendor_id (FK)`, `contract_name`, `contract_value NUMERIC(19,4)`, `previous_contract_value NUMERIC(19,4)`, `currency CHAR(3) DEFAULT 'INR'`, `start_date DATE`, `end_date DATE`, `renewal_date DATE`, `auto_renew BOOLEAN DEFAULT TRUE`, `renewal_owner_id (FK organization_members)`, `approval_status` (`PENDING_REVIEW|APPROVED|RENEGOTIATE|DECLINED`), `created_at`, `updated_at`.
- **`audit_logs`**: `id (UUID PK)`, `organization_id (FK NULL)`, `user_id (FK)`, `action VARCHAR(80)`, `resource_type VARCHAR(60)`, `resource_id UUID`, `details JSONB`, `ip_address VARCHAR(45)`, `created_at TIMESTAMPTZ`.

### 3.4 AI Financial Assistant
- **`ai_conversations`**: `id (UUID PK)`, `user_id (FK)`, `organization_id (FK NULL)`, `scope` (`PERSONAL|BUSINESS`), `title`, `created_at`, `updated_at`.
- **`ai_messages`**: `id (UUID PK)`, `conversation_id (FK)`, `sender` (`USER|ASSISTANT`), `content TEXT`, `tools_invoked JSONB`, `citations JSONB`, `created_at`.

---

## 4. Critical Indexing Strategy

```sql
CREATE INDEX idx_subscriptions_user_status_next ON subscriptions (user_id, status, next_billing_date);
CREATE INDEX idx_payments_user_date ON payments (user_id, payment_date DESC);
CREATE INDEX idx_notifications_user_unread ON notifications (user_id, read_status, created_at DESC);
CREATE INDEX idx_org_members_org_dept ON organization_members (organization_id, department_id);
CREATE INDEX idx_business_licenses_org_renewal ON business_licenses (organization_id, renewal_date);
CREATE INDEX idx_license_assignments_org_license ON license_assignments (organization_id, license_id, status);
CREATE INDEX idx_contracts_org_renewal ON contracts (organization_id, renewal_date, approval_status);
CREATE INDEX idx_audit_logs_org_created ON audit_logs (organization_id, created_at DESC);
```

