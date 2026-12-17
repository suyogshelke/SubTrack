# 07 — REST API Specification (`/api/v1`)

## 1. Conventions & Response Envelope

- **Base Path:** `/api/v1`
- **Authentication:** `Authorization: Bearer <jwt_access_token>` (plus `HttpOnly; Secure; SameSite=Lax` rotating refresh cookie).
- **Monetary Representation:** Decimal strings or JSON numbers paired with ISO 4217 `currency` (`"499.00"`, `"INR"`).
- **Timestamps:** ISO-8601 UTC (`2026-12-16T15:03:58Z`).

### Standard Success Envelope
```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 0,
    "size": 20,
    "totalElements": 42,
    "timestamp": "2026-12-16T15:03:58Z"
  }
}
```

### Standard Error Envelope (RFC 7807-aligned)
```json
{
  "success": false,
  "error": {
    "code": "LICENSE_CAPACITY_EXCEEDED",
    "message": "All 20 seats for Figma Organization are already assigned.",
    "fieldErrors": {},
    "traceId": "9f8c2a1b"
  }
}
```

---

## 2. Endpoint Inventory

### 2.1 Authentication & User Profile
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public | Create account + default preferences |
| `POST` | `/api/v1/auth/login` | Public | Issue JWT access token + rotating refresh token |
| `POST` | `/api/v1/auth/refresh` | Refresh Cookie | Rotate refresh token & issue new access token |
| `POST` | `/api/v1/auth/logout` | Authenticated | Revoke active refresh token family |
| `POST` | `/api/v1/auth/forgot-password` | Public | Trigger secure password reset token email |
| `POST` | `/api/v1/auth/reset-password` | Public | Complete password reset |
| `GET` | `/api/v1/auth/me` | Authenticated | Current user profile, roles, plan, org memberships |
| `PUT` | `/api/v1/users/preferences` | Authenticated | Persist theme, accent color, density, animation level, currency |

### 2.2 Personal Subscriptions, Providers, Categories & Payments
| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/categories` | List built-in & custom categories |
| `GET` | `/api/v1/providers` | Search catalog of common SaaS/consumer providers |
| `GET` | `/api/v1/subscriptions` | Paginated filterable list (`status`, `categoryId`, `cycle`, `q`, `sort`) |
| `POST` | `/api/v1/subscriptions` | Create subscription (validates positive `BigDecimal`, valid cycle) |
| `POST` | `/api/v1/subscriptions/import-csv` | Parse uploaded CSV transactions & bulk-import confirmed recurring items |
| `GET` | `/api/v1/subscriptions/{id}` | Subscription detail + price history |
| `PUT` | `/api/v1/subscriptions/{id}` | Update subscription; records `subscription_price_history` if amount changed |
| `DELETE` | `/api/v1/subscriptions/{id}` | Soft/hard remove user-owned subscription |
| `PATCH` | `/api/v1/subscriptions/{id}/pause` | Transition to `PAUSED` |
| `PATCH` | `/api/v1/subscriptions/{id}/resume` | Transition back to `ACTIVE` & recalculate next billing date |
| `PATCH` | `/api/v1/subscriptions/{id}/cancel` | Transition to `CANCELLED` (excluded from future forecasts) |
| `GET` | `/api/v1/payments` | Full payment ledger |
| `POST` | `/api/v1/payments` | Manually log a subscription payment |
| `GET` | `/api/v1/payments/upcoming?days=30` | Chronological upcoming payments |
| `GET` | `/api/v1/payments/history` | Historical paid/refunded payments |

### 2.3 Calendar, Analytics, Reports & Notifications
| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/calendar/events?from=&to=` | Scheduled renewals & trial expirations in window |
| `GET` | `/api/v1/calendar/export.ics` | Download RFC 5545 `.ics` feed of upcoming renewals |
| `GET` | `/api/v1/analytics/overview?currency=INR` | KPIs, Health Score + explanation, top costly items |
| `GET` | `/api/v1/analytics/monthly?months=12` | Monthly historical vs projected trend |
| `GET` | `/api/v1/analytics/categories` | Category-wise normalized monthly & annual spend |
| `GET` | `/api/v1/analytics/forecast?months=12` | Month-by-month commitment forecast |
| `GET` | `/api/v1/analytics/savings` | Context-aware duplicates, price increases, dormant trials & annual savings |
| `GET` | `/api/v1/reports/export?type=&format=PDF\|CSV\|XLSX` | Stream generated financial report |
| `GET` | `/api/v1/notifications` | Paginated user/org alerts |
| `PATCH` | `/api/v1/notifications/{id}/read` | Mark single alert read |
| `PATCH` | `/api/v1/notifications/read-all` | Mark all alerts read |

### 2.4 Business SaaS Management (Tenant + RBAC Guarded)
| Method | Endpoint | Min Role | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/organizations` | Authenticated | Create new organization workspace (caller becomes `OWNER`) |
| `GET` | `/api/v1/organizations/{orgId}` | `MEMBER` | Organization overview & KPIs |
| `GET/POST` | `/api/v1/organizations/{orgId}/departments` | `ADMIN`/`FINANCE` | Manage departments & monthly budgets |
| `GET` | `/api/v1/organizations/{orgId}/members` | `MANAGER` | List employees + license summary |
| `POST` | `/api/v1/organizations/{orgId}/members/invite` | `ADMIN` | Invite employee & assign department/role |
| `GET/POST` | `/api/v1/organizations/{orgId}/licenses` | `FINANCE`/`ADMIN` | List & register SaaS software license pools |
| `PUT` | `/api/v1/organizations/{orgId}/licenses/{licenseId}` | `ADMIN` | Update seat counts, cost per seat, renewal date |
| `POST` | `/api/v1/organizations/{orgId}/licenses/{licenseId}/assign` | `ADMIN` | Atomically assign seat (`used < total`) + audit log |
| `POST` | `/api/v1/organizations/{orgId}/licenses/{licenseId}/unassign` | `ADMIN` | Reclaim seat + audit log |
| `GET/POST` | `/api/v1/organizations/{orgId}/vendors` | `FINANCE` | Vendor directory |
| `GET/POST` | `/api/v1/organizations/{orgId}/contracts` | `FINANCE` | Contracts & renewal tracking |
| `PATCH` | `/api/v1/organizations/{orgId}/contracts/{contractId}/approval` | `OWNER`/`FINANCE` | Approve, flag for renegotiation, or decline renewal + audit log |
| `GET` | `/api/v1/organizations/{orgId}/analytics` | `MANAGER` | Dept spend, unused license waste, vendor rankings |
| `GET` | `/api/v1/organizations/{orgId}/audit-logs` | `ADMIN`/`OWNER` | Searchable immutable org audit trail |

### 2.5 AI Financial Assistant & Billing
| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/v1/ai/chat` | Execute tool-backed query in `PERSONAL` or `BUSINESS` scope (`orgId` validated) |
| `GET` | `/api/v1/ai/conversations` | List user's prior assistant threads |
| `GET` | `/api/v1/ai/conversations/{id}` | Fetch conversation message history & tool citations |
| `GET` | `/api/v1/billing/plans` | Public pricing tier catalog (`Free`, `Personal Pro`, `Business Starter`, `Business Growth`) |
| `POST` | `/api/v1/billing/checkout` | Initiate plan upgrade session |

