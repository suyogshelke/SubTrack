# 05 — System Architecture

## 1. High-Level Architectural Style

SubTrack adopts a **Modular Monolith** backend architecture paired with a **Feature-Based React SPA** frontend. Starting as a modular monolith avoids premature distributed-systems overhead (network hops, distributed transactions, split schemas) while maintaining strict module boundaries so high-load domains (e.g., Analytics, Notifications, AI) can extract cleanly into services if scale demands.

```mermaid
flowchart TB
    U["Web Browser / Future Mobile & Extension Clients"]
    CDN["Cloudflare / Reverse Proxy & TLS"]
    FE["React 18 + TypeScript + Vite SPA<br/>(TanStack Query · Zustand · Recharts · R3F/Three.js)"]
    API["Spring Boot 3 / Java 21 Modular Monolith<br/>(/api/v1 REST + OpenAPI + Spring Security + JWT)"]

    subgraph MODULES["Backend Business Modules"]
        direction LR
        PERSONAL["Personal Domain<br/>auth · user · subscription<br/>payment · category · calendar<br/>analytics · report"]
        BUSINESS["Business Domain<br/>organization · employee<br/>license · vendor · contract<br/>audit"]
        SHARED["Cross-Cutting Intelligence<br/>notification · scheduler<br/>ai-query-tools · billing"]
    end

    PG[("PostgreSQL 16<br/>Flyway Migrations · UUID · NUMERIC(19,4)")]
    RD[("Redis 7<br/>Analytics Cache · Rate Limits · Refresh Blocklist")]
    MAIL["SMTP / Email Provider"]

    U --> CDN --> FE --> API
    API --> MODULES
    MODULES --> PG
    MODULES --> RD
    SHARED --> MAIL
```

---

## 2. Backend Module Architecture (Java 21 + Spring Boot)

Every domain module under `com.subtrack.<module>` follows strict vertical separation:
- `controller/` — HTTP transport, request validation (`@Valid`), OpenAPI annotations, response wrapping. **Zero business logic.**
- `service/` — Transactional boundaries (`@Transactional`), tenant/ownership enforcement, `BigDecimal` calculations.
- `repository/` — Spring Data JPA interfaces + optimized PostgreSQL queries.
- `entity/` — JPA entities mapped to Flyway-managed tables (UUID PKs, UTC `Instant`, `BigDecimal`).
- `dto/` — Immutable Java `record` types for requests and responses.
- `mapper/` — Pure entity ↔ DTO mappers.
- `validation/` — Custom domain validators (billing intervals, currency ISO 4217, seat bounds).

### Key Technical Safeguards
1. **Financial Precision:** All amounts use `BigDecimal` with explicit `RoundingMode.HALF_UP` and scale 4 (`NUMERIC(19,4)` in PostgreSQL). Floating-point types (`float`, `double`) are prohibited in monetary flows.
2. **Multi-Tenant Isolation:** Business endpoints validate `SecurityContext` user membership and role against `organization_id` via an `OrganizationAuthorizationService` / `@PreAuthorize` guard before any repository call.
3. **Deterministic Tool-Backed AI Layer:**
   - `AiQueryRouter` classifies user intent and invokes read-only, permission-scoped backend tool services (`AnalyticsService`, `SubscriptionService`, `LicenseService`, `ContractService`).
   - Returns structured responses containing `answer`, `toolsInvoked[]`, `citations[]` (exact record IDs and calculated `BigDecimal` totals), and optional `suggestedFollowUps[]`.
   - Swapping in an LLM provider (Gemini/OpenAI function calling) later only replaces the intent/synthesis layer while keeping the exact same authorized backend tool contract.
4. **Idempotent Scheduled Jobs:** Daily renewal scanner (`09:00 UTC` via `@Scheduled` + ShedLock/DB idempotency key `subscription_id + billing_date + notification_type`) ensures zero duplicate alerts across restarts or replicas.

---

## 3. Frontend Component Architecture (React + TypeScript + Vite)

```text
frontend/src/
├── app/                # Router, AppProviders, ErrorBoundary
├── styles/             # CSS design tokens (themes.css, glassmorphism.css, animations.css, globals.css)
├── types/              # Domain types (personal, business, ai, theme, api)
├── lib/                # Currency/BigInt-safe math, date/cycle utilities, CSV parser, ICS generator, AI query engine
├── store/              # Zustand stores (theme/ui preferences + interactive workspace state)
├── components/
│   ├── ui/             # GlassCard, Button, Badge, Modal, Select, Input, EmptyState, Toast
│   ├── layout/         # AppShell, Sidebar, Header, EnvironmentSwitcher, NotificationDrawer
│   ├── animations/     # AnimatedNumber, PageTransition, TiltGlassCard
│   ├── charts/         # SpendingTrendChart, CategoryDonutChart, DepartmentSpendChart, ForecastChart
│   └── three/          # SubscriptionOrb (Three.js/R3F) + Lazy 3D SceneContainer with fallback
└── features/
    ├── landing/        # Hero, 3D showcase, pricing tiers, feature tour
    ├── auth/           # Login, Signup, Forgot Password, Demo quick-switch
    ├── dashboard/      # Personal Dashboard + Health Score breakdown
    ├── subscriptions/  # CRUD table/cards, Add/Edit modal, CSV statement importer, Payment history
    ├── calendar/       # Monthly/Weekly/Daily smart renewal calendar + .ics export
    ├── analytics/      # Spending intelligence, duplicate & price-hike detectors, 12-mo forecast
    ├── ai-assistant/   # Tool-backed AI financial chat with live tool provenance badges
    ├── reports/        # Printable & downloadable CSV/JSON/PDF report builder
    ├── business/       # Org Dashboard, Licenses, Employees, Vendors/Contracts/Approvals, Audit Logs
    └── settings/       # Theme & Accent Studio, Density, Animation Intensity, Profile & Plan Billing
```

### Performance & Resilience Rules
- **Code Splitting:** Heavy routes and Three.js WebGL scenes load lazily (`React.lazy` + `Suspense`) with an automatic SVG/CSS orb fallback on `prefers-reduced-motion`, low-memory devices, or WebGL unavailability.
- **Data Validation:** All forms enforce `React Hook Form` + `Zod` schemas mirroring backend DTO constraints.
- **State Discipline:** Zustand stores persist versioned UI preferences (`subtrack-prefs-v1`) and prototype workspace data cleanly with selector hooks to prevent unnecessary tree re-renders.

