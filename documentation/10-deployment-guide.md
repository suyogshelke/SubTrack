# 10 — Development Roadmap & Deployment Guide

## 1. 14-Milestone Development Roadmap

| Milestone | Scope | Status |
| --- | --- | --- |
| **M1: Product Docs & Architecture** | PRD, Personas, Features, Journeys, System Arch, DB ER, API Spec, QA & DevOps Docs | In Progress (Current) |
| **M2: UI/UX Design & Clickable Prototype** | Dark/Light Design System, 3D Orb, All Personal & Business Screens Interactive | In Progress (Current) |
| **M3: Backend & Infra Initialization** | Spring Boot 3 / Java 21, Maven Wrapper, Docker Compose (Postgres 16 + Redis 7), Flyway | Pending Approval |
| **M4: Auth & Security Foundation** | JWT + Rotating Refresh Tokens, Argon2/BCrypt, RBAC, CORS/Headers, Rate Limiting | Planned |
| **M5: Personal Subscription Engine** | CRUD, Billing Cycle Math, CSV Statement Import, Price History | Planned |
| **M6: Payments & Renewal Scheduler** | Payment Ledger, Smart Calendar `.ics` feed, Daily Idempotent Notification Job | Planned |
| **M7: Spending Intelligence & Forecast** | Multi-currency FX, Context-aware Duplicate Detection, Health Score, 12-mo Forecast | Planned |
| **M8: Reports & Exports** | Streaming PDF / CSV / Excel reports | Planned |
| **M9: Business Organization & RBAC** | Multi-tenant Orgs, Departments, Member Invites, Tenant Isolation Guards | Planned |
| **M10: SaaS Licenses, Vendors & Contracts** | Atomic Seat Assignment, Dormant License Detection, Renewal Approvals, Audit Logs | Planned |
| **M11: Tool-Backed AI Assistant** | Deterministic Financial Query Engine + Optional LLM Function-Calling Adapter | Planned |
| **M12: Full-Stack Integration** | Wire React TanStack Query services to `/api/v1`, remove prototype seed fallback | Planned |
| **M13: Automated Testing & Hardening** | Testcontainers Suite, Playwright E2E, k6 Load Tests, OWASP ZAP Scan | Planned |
| **M14: Production Deployment & Monitoring** | CI/CD Pipeline, Prometheus + Grafana Dashboards, Automated DB Backups | Planned |

---

## 2. Deployment Architecture

```text
Internet / TLS
   └── Cloudflare CDN / WAF
         ├── Static SPA Hosting (Vercel / Cloudflare Pages / Nginx)
         └── Spring Boot Modular Monolith Container (Render / Railway / AWS ECS)
               ├── Managed PostgreSQL 16 (Daily automated snapshots + PITR)
               ├── Managed Redis 7 (Cache + Rate Limit Store)
               └── Prometheus + Grafana Telemetry (/actuator/prometheus)
```

---

## 3. Environment Separation & CI/CD Pipeline

1. **Environments:**
   - `dev`: Local Docker Compose (PostgreSQL, Redis, Mailpit) + Vite hot reload (`http://localhost:5173`).
   - `staging`: Mirror production container build, Flyway dry-run + test data, automated Playwright smoke suite.
   - `prod`: Secrets injected via cloud secret manager (never committed to repo), strict CORS allowlist, scheduled encrypted backups with periodic restore verification.
2. **GitHub Actions CI/CD Workflow:**
   - On PR: Frontend (`tsc`, `eslint`, `vitest`, `vite build`) + Backend (`mvnw test`, Testcontainers integration tests, dependency vulnerability audit).
   - On `main`: Build multi-stage Docker images → push to registry → deploy `staging` → smoke test → manual approval gate → rolling deploy `production` with instant rollback tag.

