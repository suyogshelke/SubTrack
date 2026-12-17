-- V3: Business Organizations, Departments, Members, SaaS Licenses, Assignments, Contracts, Audit Logs & AI

CREATE TABLE organizations (
    id UUID PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(120) NOT NULL UNIQUE,
    owner_id UUID NOT NULL REFERENCES users(id),
    company_email VARCHAR(190) NOT NULL,
    industry VARCHAR(80),
    subscription_plan VARCHAR(50) NOT NULL DEFAULT 'Business Growth',
    default_currency CHAR(3) NOT NULL DEFAULT 'INR',
    annual_saas_budget NUMERIC(19, 4) NOT NULL DEFAULT 0.0000,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE departments (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    monthly_budget NUMERIC(19, 4) NOT NULL DEFAULT 0.0000,
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE organization_members (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id),
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL,
    department_id UUID REFERENCES departments(id),
    role VARCHAR(30) NOT NULL DEFAULT 'MEMBER',
    invite_status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    joined_at DATE NOT NULL,
    avatar_initials VARCHAR(6) NOT NULL,
    UNIQUE (organization_id, email)
);

CREATE TABLE business_licenses (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    department_id UUID REFERENCES departments(id),
    software_name VARCHAR(120) NOT NULL,
    vendor_name VARCHAR(100) NOT NULL,
    license_type VARCHAR(30) NOT NULL DEFAULT 'PER_SEAT',
    total_licenses INT NOT NULL CHECK (total_licenses >= 0),
    used_licenses INT NOT NULL DEFAULT 0 CHECK (used_licenses >= 0 AND used_licenses <= total_licenses),
    cost_per_license NUMERIC(19, 4) NOT NULL CHECK (cost_per_license >= 0),
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    billing_cycle VARCHAR(30) NOT NULL DEFAULT 'MONTHLY',
    renewal_date DATE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    logo_color VARCHAR(16) NOT NULL DEFAULT '#9B8CFF',
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE license_assignments (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    license_id UUID NOT NULL REFERENCES business_licenses(id) ON DELETE CASCADE,
    employee_id UUID NOT NULL REFERENCES organization_members(id) ON DELETE CASCADE,
    assigned_at TIMESTAMP WITH TIME ZONE NOT NULL,
    last_activity_at TIMESTAMP WITH TIME ZONE NOT NULL,
    activity_source VARCHAR(30) NOT NULL DEFAULT 'MANUAL',
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    UNIQUE (license_id, employee_id)
);

CREATE TABLE contracts (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    vendor_name VARCHAR(120) NOT NULL,
    contact_email VARCHAR(190) NOT NULL,
    website VARCHAR(255),
    contract_name VARCHAR(160) NOT NULL,
    contract_value NUMERIC(19, 4) NOT NULL CHECK (contract_value >= 0),
    previous_contract_value NUMERIC(19, 4) NOT NULL DEFAULT 0.0000,
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    renewal_date DATE NOT NULL,
    auto_renew BOOLEAN NOT NULL DEFAULT TRUE,
    renewal_owner_id UUID REFERENCES organization_members(id),
    approval_status VARCHAR(30) NOT NULL DEFAULT 'PENDING_REVIEW',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id),
    actor_name VARCHAR(120) NOT NULL,
    actor_role VARCHAR(30) NOT NULL,
    action VARCHAR(80) NOT NULL,
    resource_type VARCHAR(60) NOT NULL,
    resource_id VARCHAR(80) NOT NULL,
    summary TEXT NOT NULL,
    ip_address VARCHAR(45) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE ai_conversations (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    scope VARCHAR(20) NOT NULL DEFAULT 'PERSONAL',
    title VARCHAR(160) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE ai_messages (
    id UUID PRIMARY KEY,
    conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
    sender VARCHAR(20) NOT NULL,
    content TEXT NOT NULL,
    tools_invoked TEXT,
    highlights TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_org_members_org_dept ON organization_members (organization_id, department_id);
CREATE INDEX idx_business_licenses_org_renewal ON business_licenses (organization_id, renewal_date);
CREATE INDEX idx_license_assignments_org_license ON license_assignments (organization_id, license_id, status);
CREATE INDEX idx_contracts_org_renewal ON contracts (organization_id, renewal_date, approval_status);
CREATE INDEX idx_audit_logs_org_created ON audit_logs (organization_id, created_at DESC);

