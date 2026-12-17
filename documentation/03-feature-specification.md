# 03 — Feature Specification

## 1. Personal Subscription Management Modules

### P1. Personal Dashboard
- **6 Top-Level KPI Cards:**
  1. **Active Subscriptions:** Count of subscriptions with `status = ACTIVE` or `TRIAL` (breakdown shown subtly).
  2. **Monthly Equivalent Spending:** Sum of normalized monthly costs in display currency (`INR` default) for `ACTIVE` subscriptions (`PAUSED`, `CANCELLED`, `EXPIRED` excluded from active burn; `TRIAL` shown separately as upcoming commitment).
  3. **Projected Annual Spending:** `monthlyEquivalent * 12` plus scheduled annual/semi-annual renewals.
  4. **Upcoming Payments (Next 14 Days):** Total amount and count due within 14 days.
  5. **Potential Savings:** Sum of annualizable waste from flagged duplicates, unused/paused candidates, and dormant trials.
  6. **Subscription Health Score (0–100):** Transparent composite score computed from:
     - *Overlap / Duplicate Penalty* (up to -20 pts)
     - *Unreviewed Price Increase Penalty* (up to -15 pts)
     - *Expiring Unmanaged Trials* (up to -15 pts)
     - *Spend Concentration / Budget Adherence* (up to -20 pts)
     - *Reminder Coverage & Active Tracking Hygiene* (+30 base stability)
     - Includes an interactive breakdown explanation showing exact reasons & point deductions.
- **Visualizations & Widgets:**
  - 6-month historical + 6-month projected spending area/bar chart.
  - Category-wise allocation donut chart.
  - Chronological Upcoming Payments timeline.
  - Top 5 Most Expensive Subscriptions (normalized monthly & annual).
  - Recent Activity feed & AI-generated Financial Insights.

### P2. Subscription Management & CSV Discovery
- **Fields:** `subscriptionName`, `serviceProvider`, `category`, `amount` (`BigDecimal`), `currency` (ISO 4217), `billingFrequency` (`WEEKLY`, `MONTHLY`, `QUARTERLY`, `HALF_YEARLY`, `YEARLY`, `CUSTOM` with `customIntervalDays`), `startDate`, `nextBillingDate`, `paymentMethodLabel` (display label only, e.g., `"HDFC Millennia ••4219"`), `status` (`ACTIVE`, `PAUSED`, `CANCELLED`, `EXPIRED`, `TRIAL`), `reminderDaysBefore` (`1 | 3 | 7 | 14`), `reminderEnabled`, `notes`, `logoIcon`.
- **Actions:** Add, Edit, Pause, Resume, Cancel, Delete, Record Payment, View Price & Payment History.
- **CSV Statement Import (Personal Discovery):**
  - Client/server parses uploaded bank/card CSV (`date, description, amount, currency`) without collecting banking credentials.
  - Groups repeated merchant descriptions (`NETFLIX.COM`, `SPOTIFY`, `GITHUB`, `GOOGLE *ONE`) with consistent cadence (7d / 30d / 365d) and surfaces candidate subscriptions for one-click import.

### P3. Smart Renewal Calendar
- **Views:** Month grid, 7-day Weekly Agenda, and Selected-Day Breakdown drawer.
- **Capabilities:** Displays renewal chips colored by category/status, Trial Expiration countdown alerts (`TRIAL` highlighted in `#FFB86B` warning tone), reminder toggle per item, renewal history log, and RFC 5545 `.ics` calendar export (`BEGIN:VCALENDAR ... VEVENT`).

### P4. Spending Intelligence
- **Monthly Normalization Rules:**
  - `WEEKLY`: `amount * 52 / 12`
  - `MONTHLY`: `amount`
  - `QUARTERLY`: `amount / 3`
  - `HALF_YEARLY`: `amount / 6`
  - `YEARLY`: `amount / 12`
  - `CUSTOM`: `amount * (365.25 / 12) / customIntervalDays`
- **Multi-Currency Handling:** Every transaction preserves original `amount` + `currency`; dashboard aggregation converts via timestamped reference FX rates (base `INR` default, switchable to `USD`, `EUR`, `GBP`).
- **Context-Aware Duplicate Detection:** Evaluates functional capability tags (`cloud_storage`, `video_streaming`, `ai_coding_assistant`, `design_suite`, `music_streaming`) rather than naive string similarity. Example: flags `Google One 2TB` + `Dropbox Plus` as overlapping cloud storage and computes annual savings if consolidated.
- **Price Increase Detection:** Compares verified historical `price_history` / prior `payments` records for the same subscription. Example: `₹499 → ₹599` surfaces `+20.0%` increase and `+₹1,200/yr` annualized impact.
- **Spending Forecast:** Projects next 12 months by iterating actual `next_billing_date` schedules of `ACTIVE` (and optional `TRIAL` conversion) subscriptions, automatically handling leap years and month-end clamping (e.g., Jan 31 monthly -> Feb 28/29 -> Mar 31) and excluding `CANCELLED`/`PAUSED`/`EXPIRED`.

### P5. Tool-Backed AI Financial Assistant
- **Architecture:** Deterministic natural-language intent & entity router backed by pure, auditable query tools (and designed with an OpenAI/Gemini tool-calling adapter interface for future LLM upgrade).
- **Supported Tools:**
  - `get_spending_summary(scope, period)`
  - `get_top_subscriptions(limit)`
  - `calculate_savings_opportunities(scope)`
  - `get_upcoming_renewals(days)`
  - `compare_periods(currentMonth, previousMonth)`
  - `get_business_license_waste(orgId)`
  - `get_department_spending(orgId)`
  - `get_pending_contract_approvals(orgId)`
- **Guardrail:** Assistant responses always cite the exact tools invoked and never fabricate unverified amounts.

### P6. Reports
- Generates live preview tables & downloadable **CSV**, **JSON**, and **Printable PDF** reports for: Monthly Expenditure, Annual Projection, Category Breakdown, Savings Opportunity, Payment Calendar, and Business SaaS Utilization.

---

## 2. Business SaaS Management Modules

### B1. Organization & Department Management
- Organization creation, workspace settings, department hierarchy (`Engineering`, `Design`, `Product`, `Sales & GTM`, `Operations`), role-based access control (`OWNER`, `ADMIN`, `FINANCE`, `MANAGER`, `MEMBER`).
- Tenant isolation rule: all business resources carry `organization_id` and validate caller role & membership before access.

### B2. SaaS License Management
- Tracks software license pools (`Microsoft 365`, `Slack`, `Figma`, `GitHub Enterprise`, `Notion`, `Linear`, etc.): `totalLicenses`, `usedLicenses` (derived/synchronized from active assignments), `unusedLicenses = totalLicenses - usedLicenses`, `costPerLicense`, `billingCycle`, `renewalDate`, `utilizationPercent`, `monthlyWasteAmount`, `annualWasteAmount`.
- Atomic seat checks prevent assigning more seats than `totalLicenses`.

### B3. Employee License Tracking
- Tracks employee name, email, department, role, assigned software licenses, per-seat cost, assignment timestamp, and authorized `lastActivityAt` (sourced exclusively from admin-uploaded CSV/directory or authorized IdP/SCIM sync — **never** invasive monitoring).
- Highlights dormant seats (e.g., `lastActivityAt > 30 days ago`) for ethical license reclamation.

### B4. Vendor, Contract & Renewal Governance
- Vendor contact directory, contract value, start/end/renewal dates, `autoRenew` flag, `renewalOwner`, prior vs proposed contract pricing comparison, and interactive approval state machine (`PENDING_REVIEW` → `APPROVED` | `RENEGOTIATE` | `CANCELLED_AT_RENEWAL`).

### B5. Business Intelligence & Audit Logs
- Department spend charts, vendor spend rankings, license utilization bars, recoverable savings summary, and immutable append-only `audit_logs` capturing `actor`, `action`, `resourceType`, `resourceId`, `metadata`, `ipAddress`, and UTC `createdAt`.

