# 09 — Testing & Quality Assurance Strategy

## 1. Testing Pyramid & Toolchain

| Layer | Backend Stack | Frontend Stack | Target Coverage |
| --- | --- | --- | --- |
| **Unit Tests** | JUnit 5 + Mockito | Vitest | 85%+ on calculation, billing, AI-tool & authorization logic |
| **Component / Slice Tests** | `@WebMvcTest` / `@DataJpaTest` | React Testing Library + Vitest | Forms, validation, theme/currency switching, guarded UI states |
| **Integration Tests** | Spring Boot Test + **Testcontainers** (PostgreSQL + Redis) | MSW / API contract tests | End-to-end persistence, Flyway migrations, tenant isolation |
| **E2E Browser Flows** | — | Playwright | Auth, Personal CRUD, CSV import, AI queries, Business license assignment |
| **Security & Perf** | OWASP ZAP, Dependency-Check | Lighthouse, k6 | Auth bypass, IDOR/cross-tenant checks, p95 latency < 200ms |

---

## 2. Critical Domain Test Matrix

### A. Monetary & Billing Cycle Accuracy
- Reject negative amounts (`amount < 0`) and invalid ISO 4217 currency codes.
- Reject `CUSTOM` billing cycle when `customIntervalDays <= 0`.
- Verify `BigDecimal` monthly normalization across `WEEKLY`, `MONTHLY`, `QUARTERLY`, `HALF_YEARLY`, `YEARLY`, and `CUSTOM`.
- Verify month-end and leap-year renewal rollovers (e.g., `2024-01-31` monthly -> `2024-02-29` -> `2024-03-31`; `2025-01-31` -> `2025-02-28`).
- Verify `CANCELLED`, `PAUSED`, and `EXPIRED` subscriptions are excluded from forward recurring forecasts.

### B. Multi-Tenant Business Isolation & Concurrency
- **Cross-Tenant IDOR Guard:** User belonging to Org A calling `/api/v1/organizations/{orgB}/licenses` or `/contracts/{contractB}` MUST receive `403 Forbidden`.
- **RBAC Enforcement:** `MEMBER` cannot assign licenses, invite users, or approve renewals.
- **Seat Capacity & Concurrency:** Concurrent seat assignment requests for the last remaining license seat (using optimistic locking `@Version` or `SELECT ... FOR UPDATE`) MUST succeed for exactly one caller and return `409 Conflict` (`LICENSE_CAPACITY_EXCEEDED`) for the other.
- **Audit Integrity:** Every license assignment/unassignment, invite, and renewal approval emits an `audit_logs` record inside the same DB transaction.

### C. Notification Idempotency & AI Tool Grounding
- Running the daily renewal scheduler twice on the same UTC date creates **only one** notification per `(subscription_id, billing_date, type)`.
- AI Financial Assistant tests assert that returned totals match live DB state for `PERSONAL` and `BUSINESS` scopes and never invent figures when subscriptions list is empty.

