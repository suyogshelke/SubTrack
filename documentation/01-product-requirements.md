# 01 — Product Requirements Document (PRD)

## 1. Product Identity & Vision

| Attribute | Specification |
| --- | --- |
| **Product Name** | SubTrack |
| **Tagline** | *Know Where Your Money Goes.* |
| **Category** | FinTech / Subscription & SaaS Spend Intelligence |
| **Product Model** | Multi-Tenant Dual-Environment SaaS (Personal + Business) |
| **Default Currency** | INR (`₹`) with full ISO 4217 multi-currency normalization (`USD`, `EUR`, `GBP`, etc.) |
| **Target Audience** | Individuals, freelancers, startups, mid-market teams, enterprise IT & finance |
| **Primary Platform** | Responsive Web Application (React + TypeScript + Java 21 / Spring Boot + PostgreSQL) |

### Core Mission
SubTrack is a **Subscription & Spending Intelligence Platform** — not a passive expense spreadsheet. Instead of only displaying totals, SubTrack answers actionable financial questions:
- **Personal:** Where is my money going? Which subscriptions overlap or go unused? Which vendor raised prices silently? What will next month and the next 12 months cost? How much can I save annually?
- **Business:** What is our true organization-wide SaaS run-rate? Which employees hold unassigned or inactive licenses? Which departments are over budget? Which vendor contracts renew soon and lack owner approval?

---

## 2. Scope: Dual-Environment Strategy (From Day One)

SubTrack builds **Personal Subscription Management** and **Business SaaS Management** simultaneously within a shared modular monolith and unified visual shell, enforcing strict tenant boundaries between personal user data and organization-scoped assets.

### 2.1 Personal Environment Capabilities
1. **Personal Dashboard:** 6 core KPIs (Active Subscriptions, Monthly Equivalent Spend, Projected Annual Spend, Upcoming Payments, Potential Savings, Subscription Health Score 0–100), spending trend chart, category allocation, upcoming timeline, top costly items, recent activity, AI insights.
2. **Subscription Lifecycle CRUD:** Manual entry + CSV statement discovery, 6 billing frequencies (`Weekly`, `Monthly`, `Quarterly`, `Half-Yearly`, `Yearly`, `Custom`), 5 lifecycle statuses (`Active`, `Paused`, `Cancelled`, `Expired`, `Trial`), custom reminders, notes, payment method labels (never raw card numbers/CVV/bank passwords).
3. **Smart Renewal Calendar:** Monthly, Weekly, and Daily views, trial expiration countdowns, reminder triggers, historical renewals, RFC 5545 `.ics` calendar export.
4. **Spending Intelligence:** Context-aware duplicate/overlap detection, verified price-increase impact detection, deterministic 12-month forecast, explainable Subscription Health Score.
5. **Tool-Backed AI Financial Assistant:** Natural-language financial Q&A executed exclusively over authorized backend/state query tools (no hallucinated numbers), extensible to LLM tool-calling later.
6. **Reports & Exports:** Monthly/annual spend, category breakdown, savings opportunity report, payment calendar in CSV, JSON, and printable PDF formats (Excel `.xlsx` in backend export service).

### 2.2 Business SaaS Environment Capabilities
1. **Organization & Workspace Management:** Multi-tenant organization profiles, member invitations, department structures, RBAC (`OWNER`, `ADMIN`, `FINANCE`, `MANAGER`, `MEMBER`).
2. **SaaS License Pool Management:** Seat capacity (`total_licenses`, `used_licenses`, unused delta), cost per seat, billing frequency, utilization rate, waste valuation.
3. **Employee License Tracking:** Department mapping, seat assignments, cost attribution, authorized SSO/SCIM or admin-supplied last activity timestamps (zero covert employee surveillance).
4. **Vendor, Contract & Renewal Governance:** Vendor directory, contract term tracking, auto-renew alerts, historical cost delta, renewal owner assignment, explicit approval workflow (`PENDING`, `APPROVED`, `RENEGOTIATE`, `DECLINED`).
5. **Business Intelligence & Immutable Audit Trail:** Department spend attribution, recoverable waste analysis, vendor spend ranking, and append-only audit logs for all license, member, and approval actions.

---

## 3. SaaS Monetization & Plan Entitlements

| Plan | Launch Price (INR) | Target Segment | Key Entitlements |
| --- | --- | --- | --- |
| **Free** | `₹0 / mo` | Individuals getting started | Up to 5 active subscriptions, basic analytics, renewal reminders, manual entry |
| **Personal Pro** | `₹149 / mo` | Power users & freelancers | Unlimited subscriptions, CSV recurring discovery, 12-month forecast, AI Financial Assistant, duplicate & price-hike intelligence, PDF/CSV/Excel exports |
| **Business Starter** | `₹999 / mo` | Startups & small teams (up to 25 seats) | Organization dashboard, department tracking, employee directory, SaaS license pools, renewal alerts |
| **Business Growth** | `₹2,999 / mo` | Scaling orgs (unlimited seats) | Multi-department budgets, license reclamation & waste automation, renewal approval workflows, immutable audit logs, API & SSO integrations |

*(Launch pricing in INR; multi-currency checkout & annual billing discounts configurable via the Billing module.)*

---

## 4. Non-Functional Requirements

| Category | Target Requirement |
| --- | --- |
| **Financial Accuracy** | Zero floating-point arithmetic (`BigDecimal` in Java `NUMERIC(19,4)`, integer minor units / `Decimal`-safe arithmetic on frontend). ISO 4217 currency codes. |
| **Tenant Isolation** | Every business query enforces authenticated membership + RBAC against `organization_id` server-side; client-supplied org IDs are never trusted blindly. |
| **Performance** | Dashboard API p95 < 200ms (with Redis caching); frontend initial interactive paint < 1.5s; heavy 3D WebGL chunks code-split and skipped under reduced-motion/low-GPU. |
| **Security** | Argon2id / BCrypt password hashing, short-lived JWT + rotating HttpOnly refresh tokens, rate limiting, strict CORS, CSP/HSTS headers, audit logs. |
| **Privacy & Ethics** | No bank login scraping, no card PAN/CVV storage, no hidden employee activity keylogging or screen monitoring. |
| **Accessibility** | WCAG 2.1 AA contrast, keyboard-navigable forms/dialogs, `prefers-reduced-motion` compliance, screen-reader labels on financial charts & controls. |

