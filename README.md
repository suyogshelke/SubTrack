# SubTrack — Know Where Your Money Goes

> Universal Subscription & Spending Intelligence Platform for **Individuals** and **Organizations**.

SubTrack combines personal recurring expense tracking, renewal forecasting, duplicate & price-increase intelligence, real account/SMS/receipt discovery, and a tool-backed AI financial assistant with full multi-tenant **Business SaaS License, Employee, Department, Vendor & Contract Management**.

## Live Deployment

| Layer | Platform | Live URL / Endpoint | Notes |
| :--- | :--- | :--- | :--- |
| **Web App (Frontend)** | Cloudflare Workers | **https://subtrack.suyogshelke0004.workers.dev** | Deployed via [wrangler.jsonc](frontend/wrangler.jsonc) |
| **REST API (Backend)** | Render (Docker Free Tier) | https://subtrack-gu0s.onrender.com | Free tier sleeps after ~15 min inactivity (~50s cold start) |
| **API Health Check** | Spring Boot Actuator | https://subtrack-gu0s.onrender.com/actuator/health | Returns `{"status":"UP"}` when awake |
| **Database & Realtime** | Neon | Managed PostgreSQL + Neon Storage + Realtime | Configured via [neon.ts](neon.ts) and Flyway migrations |

## Architecture & Tech Stack

- **Frontend (`frontend/`)**: React, TypeScript, Vite, Tailwind CSS, Motion, Three.js / React Three Fiber (`SubscriptionOrb`), Recharts, Zustand, Lucide icons, `.ics` calendar export, and CSV statement import.
- **Backend (`backend/`)**: Java 21, Spring Boot 3.4, Spring Security + JWT, Spring Data JPA / Hibernate, PostgreSQL (`BigDecimal` / `NUMERIC(19,4)` money safety, ISO 4217 currencies, UTC timestamps), Flyway migrations, Spring Scheduler, and Gemini AI integration.
- **Cloud & Deployment**: Cloudflare Workers (`frontend/`), Render Docker web service (`render.yaml`, `backend/Dockerfile`), and Neon PostgreSQL + Object Storage + Realtime.

## Implemented Capabilities

1. **Personal Subscription Management**
   - Dark-first `#090B14` glassmorphic design system + Warm Light theme with live Accent Color, Density, and Animation Intensity controls
   - INR (`₹`) default with multi-currency conversion, billing cycle normalization (weekly/monthly/quarterly/yearly/custom), renewal calendar & `.ics` export
   - Real-only subscription discovery (linked account lookup + Jio/telecom SMS, email receipt & bank CSV scanner) and deterministic/Gemini tool-backed AI Financial Assistant
2. **Business SaaS Management**
   - Multi-tenant organization workspace, departments, employee seat assignments, license utilization tracking, vendor & contract renewal approvals, and audit logs
3. **Architecture & Specification Docs (`documentation/`)**
   - Full product requirements, personas, feature specifications, system architecture, PostgreSQL ER design, REST API contract, UI/UX guidelines, testing strategy, and deployment guide (`01` through `10`)

## Repository Layout

```text
SUBTRACK/
├── frontend/               # React + TypeScript + Vite web app & Cloudflare Worker config
├── backend/                # Java 21 + Spring Boot modular monolith + Flyway migrations
├── database/               # Local PostgreSQL Docker Compose setup (docker-compose.yml)
├── documentation/          # PRD, architecture, ER diagram, API, UI/UX, QA & DevOps docs
├── neon.ts                 # Neon infrastructure definition (Postgres, Storage, Realtime)
├── render.yaml             # Render Docker web service blueprint
├── .env.example            # Documented environment variable template (no secrets)
└── README.md
```

## Running Locally

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Backend
```bash
cd backend
./mvnw spring-boot:run        # Linux / macOS
# .\mvnw.cmd spring-boot:run  # Windows PowerShell
```


