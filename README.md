# SubTrack — Know Where Your Money Goes

> Universal Subscription & Spending Intelligence Platform for **Individuals** and **Organizations**.

SubTrack combines personal recurring expense tracking, renewal forecasting, duplicate & price-increase intelligence, and a tool-backed AI financial assistant with full multi-tenant **Business SaaS License, Employee, Department, Vendor & Contract Management**.

## Current Milestone: Stage 1 + Clickable Prototype

This repository currently contains:
1. **Complete Product & Engineering Documentation (`documentation/`)**
   - `01-product-requirements.md` — PRD, functional & non-functional requirements, SaaS pricing tiers
   - `02-user-personas.md` — Personal and Business customer personas
   - `03-feature-specification.md` — Full specification for all 15 Personal + 13 Business modules
   - `04-user-journeys.md` — End-to-end workflows for individuals and enterprise teams
   - `05-system-architecture.md` — Modular monolith backend (Java 21 + Spring Boot) & feature-based frontend architecture
   - `06-database-design.md` — Normalized PostgreSQL ER diagram (`UUID`, `NUMERIC(19,4)` / `BigDecimal`, ISO 4217, UTC), Flyway plan, tenant isolation
   - `07-api-documentation.md` — Versioned `/api/v1/` REST contract, RBAC, standardized response & error schemas
   - `08-ui-ux-guidelines.md` — Dark-first `#090B14` glassmorphism design system, typography, motion, 3D WebGL rules, light mode
   - `09-testing-strategy.md` — JUnit 5, Mockito, Testcontainers, Vitest, RTL, Playwright, k6, OWASP ZAP strategy
   - `10-deployment-guide.md` — 14-milestone roadmap, Docker Compose, GitHub Actions CI/CD, Prometheus/Grafana monitoring
2. **Interactive Clickable React + TypeScript Prototype (`frontend/`)**
   - Landing page with interactive Three.js / React Three Fiber 3D Subscription Orb & floating service cards
   - Dark-first glassmorphic design system + Warm Light theme + live Accent Color, Density, and Animation Intensity customization
   - Full Personal & Business SaaS environments with INR (`₹`) default + ISO 4217 currency conversion
   - Interactive CRUD, CSV transaction import discovery, `.ics` calendar export, license assignment/reclamation, renewal approvals, audit trail, and deterministic tool-backed AI Financial Assistant

## Repository Layout

```text
SUBTRACK/
├── frontend/               # React + TypeScript + Vite clickable SaaS prototype
├── documentation/          # Complete architecture, PRD, ER, API, UI/UX, QA & DevOps specs
├── .env.example            # Documented environment variable contract (no secrets)
├── .gitignore
└── README.md
```

*(Java 21 + Spring Boot backend, Flyway migrations, infrastructure Dockerfiles, and CI workflows will be scaffolded in Stage 3 after milestone review.)*

## Running the Frontend Prototype

```bash
cd frontend
npm install
npm run dev
```

