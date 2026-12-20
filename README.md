# Alumni Tracking System (Alumni Hub)

[![Backend CI & Container Smoke Gate](https://github.com/tonayculha/alumni_tracking_system-tonay_culha/actions/workflows/ci.yml/badge.svg)](https://github.com/tonayculha/alumni_tracking_system-tonay_culha/actions/workflows/ci.yml)
[![Live Deployment](https://img.shields.io/badge/Render-alumni--hub--web.onrender.com-8F4217)](https://alumni-hub-web.onrender.com)
[![Node.js](https://img.shields.io/badge/Node.js-20%20LTS-275C25)](https://nodejs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16--alpine-365C6D)](https://www.postgresql.org/)
[![Tests](https://img.shields.io/badge/Tests-178%20%2F%20178%20Passing-275C25)](./backend/tests)

- **Live Production App:** https://alumni-hub-web.onrender.com
- **Live Health Probe (`200 OK`):** https://alumni-hub-web.onrender.com/api/health
- **Interactive OpenAPI 3.0 Docs:** https://alumni-hub-web.onrender.com/api/swagger

> **Render Free-Tier Note:** The live web service runs on Render's free tier (`render.yaml`) and may take ~40–50 seconds to wake on an initial cold request after inactivity.

**Alumni Hub** (`Alumni Tracking System`) is a full-stack PostgreSQL-backed institutional network for **Istanbul University MIS graduates, current students, and partner recruiters**—uniting a verified member directory, peer-referred job board, duplicate-safe application pipeline, prioritized campus announcements, RBAC administration, fail-open external integrations, and an editorial **HearthCode Ember Light** interface.

---

## Table of Contents

- [Quick Start (`docker compose up --build`)](#quick-start)
- [Architecture & Layers](#architecture)
- [Middleware](#middleware)
- [Design](#design)
- [Auth](#auth)
- [Outside Services](#outside-services)
- [Database & Persistence (`ddd.md`)](#database--persistence)
- [API & MVC Surface](#api--mvc-surface)
- [Testing (`178 / 178`)](#testing)
- [CI/CD & Live Deployment](#cicd--live-deployment)

---

## Quick Start

Boot the entire PostgreSQL 16 + Express 4 stack deterministically with a single command:

```bash
docker compose up --build
```

Key local endpoints once healthy on `http://localhost:3000`:

| Surface | Path | Description |
| :--- | :--- | :--- |
| **Editorial Landing** | `/` & `/home` | `quik.md`-inspired editorial hero, scroll manifesto, and live API showcase |
| **Career Board** | `/jobs` & `/api/jobs` | Peer-referred job postings (`1:N` with `users`) & instant filtering |
| **Application Tracker** | `/applications` & `/api/applications` | Candidate lifecycle pipeline (`N:M` join with `409 Conflict` duplicate guard) |
| **Member Directory** | `/users` & `/api/users` | Verified alumni, student, faculty, and admin directory |
| **Campus Bulletins** | `/announcements` & `/api/announcements` | Categorized (`academic`, `career`, `social`) & prioritized notices |
| **Member Workspace** | `/profile` (`/dashboard`) | Personal profile, submitted applications, posted jobs, and live career tip |
| **Admin Console** | `/admin` & `/api/admin/*` | RBAC role assignment, account moderation, job moderation, and SMTP test mail |
| **Auth Views** | `/login`, `/register`, `/reset-password` | Salted `scrypt` authentication, JWT `HttpOnly` cookie session, password reset |
| **OpenAPI & Health** | `/api/swagger`, `/api/health`, `/about` | Interactive Swagger 3.0 explorer, PostgreSQL runtime probe, and architecture view |

---

## Architecture

### Layers

The backend (`backend/src/`) enforces a strict unidirectional **6-layer architecture** (`Route -> Middleware -> Controller -> Service -> Model / Provider`, plus semantic HTML `View` templates) separating HTTP transport, security/validation guards, business rules, PostgreSQL persistence, and external third-party I/O:

```text
HTTP Request (Browser or REST Client)
   │
   ▼
1. Route Layer (backend/src/routes/*.routes.js)
   │  Dispatches human MVC routes (/jobs, /users, /profile, /admin)
   │  and pure JSON REST routes (/api/jobs, /api/users, /api/auth, /api/admin)
   ▼
2. Middleware Layer (backend/src/middlewares/*.js)
   │  requestLogger -> helmet CSP -> authMiddleware -> roleMiddleware
   │  -> jobValidation -> [controllers] -> notFoundGuardian -> errorGuardian
   ▼
3. Controller Layer (backend/src/controllers/*.controller.js)
   │  Dual MVC View controllers (pre-hydrated HTML) + REST API controllers (JSON)
   ▼
4. Service Layer (backend/src/services/*.service.js)
   │  Domain invariants, RFC validation, 409 conflict mapping, email/insight assembly
   ├───────────────────────────────────────────┐
   ▼                                           ▼
5. Model Layer (PostgreSQL 16)              6. Provider Layer (External I/O)
   (backend/src/models/*.model.js)             (backend/src/providers/*.provider.js)
   Parameterized SQL over pg Pool:             Fail-open external clients w/ strict timeouts:
   user, jobPosting, application,              mailtrap.provider.js (:2525, 5s timeout)
   announcement + db/migrate.js & seed.js      externalInsight.provider.js (2.5s timeout)
```

### Directory Structure

```text
.
├── .env.example                        # Documented environment configuration template
├── .github/workflows/ci.yml            # GitHub Actions: 178 PostgreSQL tests + Docker smoke gate
├── DESIGN.md                           # AI-ready HearthCode Ember Light design system specification
├── README.md                           # Canonical system, architecture, design & deployment docs
├── brand.md                            # Brand identity, personas, voice & WCAG contrast matrix
├── ddd.md                              # Relational Data Design Document (PostgreSQL 16 schema)
├── docker-compose.yml                  # Multi-container Postgres 16 + Node 20 orchestration
├── render.yaml                         # Render Blueprint (checksPass auto-deploy + managed Postgres)
├── docs/design/
│   ├── before.png                      # 1440x900 baseline homepage screenshot prior to redesign
│   ├── after.png                       # 1440x900 redesigned HearthCode Ember Light homepage
│   ├── references.md                   # Week 09 hybrid design synthesis & eliminated UI flaws
│   └── refs/                           # Detailed breakdowns (ref-1 quik.md, ref-2, ref-3)
└── backend/
    ├── Dockerfile                      # Production Alpine Node 20 container image
    ├── package.json                    # Scripts (start, start:prod, test, migrate, seed)
    ├── public/
    │   ├── 404.html                    # Static 404 fallback template
    │   ├── css/
    │   │   ├── tokens.css              # Locked :root HearthCode Ember Light + Dark tokens
    │   │   └── style.css               # Unified editorial landing & application stylesheet
    │   ├── images/
    │   │   ├── hero-campus.webp        # 2400x1350 q=90 WebP Istanbul University main gate hero
    │   │   └── hero-campus.jpeg        # Original high-res JPEG fallback asset
    │   └── js/
    │       ├── landing.js              # Scroll-linked illumination, parallax & live API showcase
    │       └── nav.js                  # Auth-aware floating pill navbar & POST-only /logout
    ├── src/
    │   ├── app.js                      # Express middleware pipeline & Helmet CSP setup
    │   ├── server.js                   # Graceful HTTP bootstrap, migration & seed runner
    │   ├── config/                     # db.js, env.js, swagger.js
    │   ├── db/                         # migrate.js, seed.js, migrations/*.sql, seeds/*.sql
    │   ├── middlewares/                # requestLogger, authMiddleware, roleMiddleware, jobValidation, notFoundGuardian, errorGuardian
    │   ├── routes/                     # Top-level index.js, MVC routers & /api/* subrouters
    │   ├── controllers/                # Dual MVC HTML controllers & pure JSON api*.controller.js
    │   ├── services/                   # auth, user, jobPosting, application, announcement, mail, insight, health
    │   ├── models/                     # PostgreSQL models: user, jobPosting, application, announcement
    │   ├── providers/                  # mailtrap.provider.js, externalInsight.provider.js
    │   ├── utils/                      # auth.js (scrypt + JWT), fileLogger.js, logger.js, responseFormatter.js
    │   └── views/                      # home, jobs, users, applications, announcements, login, register, reset-password, profile, admin, about, 404
    └── tests/
        ├── api.test.js                 # Core REST, MVC, PostgreSQL CRUD, validation & guardian tests
        ├── auth.test.js                # Salted scrypt, JWT cookie, RBAC & ownership tests
        └── mail.test.js                # Mailtrap provider timeouts, mock safety & admin test-mail tests
```

---

## Middleware

### Before vs. After Reliability Pipeline

- **Before (Naive Express Setup)**: Ad-hoc route handlers with inconsistent payload checks, unescaped 404/500 responses risking stack trace disclosure or reflected XSS in production, and no request timing or persistent crash logs.
- **After (Hardened Guardian Pipeline in `backend/src/app.js`)**: Every HTTP request passes through a deterministic 9-stage pipeline with monotonic nanosecond timing, CSP font/script enforcement, schema validation, RBAC guards, HTML-escaped 404/5xx guardians, and non-blocking disk error logging (`logs/error.log`).

### Exact Execution Order (`backend/src/app.js`)

1. **`requestLogger` (`requestLogger.middleware.js`)**: Mounted first; records `process.hrtime.bigint()` duration across every route and static asset (`HH:MM:SS METHOD ROUTE STATUS DURATION`).
2. **`helmet` CSP**: Enforces strict Content-Security-Policy (`default-src 'self'`), explicitly allowing `https://fonts.googleapis.com` (`styleSrc`) and `https://fonts.gstatic.com` (`fontSrc`) for editorial typography.
3. **`cors` & `morgan`**: Cross-origin headers and environment-aware access logging (silenced in `NODE_ENV=test`).
4. **`express.json()` & `express.urlencoded()`**: Body parsers; malformed JSON `SyntaxError`s are intercepted cleanly as `400 Bad Request` JSON rather than `500` crashes.
5. **`express.static(publicDir)`**: Serves `/css/tokens.css`, `/css/style.css`, `/js/nav.js`, `/js/landing.js`, and `/images/hero-campus.*`.
6. **Route-Scoped Guards (`authMiddleware`, `roleMiddleware`, `validateJobPosting`)**: Enforce JWT authentication, RBAC/ownership checks, and strict `title <= 120` / required `company` schema rules.
7. **Application Routes (`src/routes/index.js`)**: Dispatches MVC views and `/api/*` JSON controllers.
8. **`notFoundGuardian` (`notFoundGuardian.middleware.js`)**: Returns JSON `404` for `/api/*` or JSON clients, and renders `views/404.html` (with `escapeHtml()` XSS protection and 5-second `/jobs` redirect) for browsers while logging asynchronously to `logs/error.log`.
9. **`errorGuardian` (`errorGuardian.middleware.js`)**: Absolute last 4-argument `(err, req, res, next)` handler; masks stack traces and internal messages in `NODE_ENV=production` (`{"status":"error","error":"internal error"}`), escapes HTML via `escapeHtml()`, and persists full crash diagnostics server-side.

---

## Design

Full design documentation lives in:
- **Brand & Persona Strategy:** [brand.md](./brand.md)
- **Design System & WCAG Contrast Matrix:** [DESIGN.md](./DESIGN.md)
- **Week 09 Hybrid References (`quik.md` + `HearthCode Ember Light`):** [docs/design/references.md](./docs/design/references.md)

### Before vs. After (`1440x900`)

| Before (`docs/design/before.png`) | After (`docs/design/after.png`) |
| :---: | :---: |
| ![Before UI Redesign](./docs/design/before.png) | ![After UI Redesign](./docs/design/after.png) |

### Token System & Three Eliminated Flaws

The UI extracts its exact palette from the locally installed **HearthCode Ember Light** (`ember-light.json`) and **Ember Dark** (`ember-dark.json`) theme files into `:root` inside `backend/public/css/tokens.css` (`--paper: #ECDFCD`, `--surface: #F7EFE6`, `--ink: #30261B` at **`11.28:1` AAA**, `--ink-muted: #5A5045` at **`6.00:1` AA**, `--action: #8F4217` Ember Terracotta CTA at **`5.41:1` AA** on paper and **`6.55:1` AA** with `#FAF5EF`, `--accent: #365C6D` Hearth Slate at **`5.50:1` AA**, and `--surface-charcoal: #1F1A17` with `--ink-on-charcoal: #F5EAD8` at **`14.48:1` AAA**).

1. **Eliminated Generic Dark-Navy SaaS Template**: Replaced the cold `#0B1120` dark dashboard hero and stock blue gradient headline with a full-viewport Istanbul University Beyazıt Gate illustration (`backend/public/images/hero-campus.webp`), warm parchment surfaces, and `Instrument Serif` + `Inter` + `JetBrains Mono` editorial typography.
2. **Eliminated Static Hero Box Clutter**: Replaced the static right-column counter card with a `quik.md`-inspired scroll-linked illumination manifesto (`THE GAP`) and an interactive framed live showcase wired directly to `GET /api/jobs` (real-time job filtering), `GET /api/insights/career-tip`, and `GET /api/health`.
3. **Eliminated Color Drift, Unicode Dingbats & Fragmented Nav**: Removed all raw hex literals outside `:root`, replaced unicode dingbat symbols with crisp `16px` monochrome inline SVGs and mono status pills, and unified all 12 views + `404`/`500` error pages under one auth-aware floating warm-charcoal pill navbar.

---

## Auth

Authentication and authorization are stateless, deterministic, and enforced across both REST endpoints and browser views:

- **Password Security**: Minimum 8-character passwords (`minlength="8"` in UI + server validation) hashed with per-user random 16-byte salts via `crypto.scryptSync` and verified in constant time with `crypto.timingSafeEqual` (`backend/src/utils/auth.js`).
- **Session Transport**: Signed HS256 JWT stored in an `HttpOnly`, `SameSite=Lax` cookie (`alumni_token`, `Secure` in production) and accepted via `Authorization: Bearer <token>` for API clients.
- **`401` vs. `403` Semantics**:
  - **`401 Unauthorized`**: Missing, malformed, or expired token on protected `/api/*` endpoints (browser requests to protected views like `/profile` or `/admin` redirect cleanly to `/login?redirect=...`).
  - **`403 Forbidden`**: Authenticated caller lacks required role or resource ownership (e.g., `student` attempting to post a job or access `/admin`, non-owner modifying another member's job posting, or self-registration attempting `role: "admin"`).
- **`POST`-Only Logout**: Logout is strictly enforced via `POST /logout` (`<form method="POST" action="/logout">` in `nav.js` and `profile.html`) and `POST /api/auth/logout`. `GET /logout` and `GET /api/auth/logout` intentionally return `404` to prevent CSRF/prefetch sign-outs.
- **Role Matrix**:

| Role | Capabilities |
| :--- | :--- |
| **`guest`** | Access `/`, `/home`, `/about`, `GET /jobs`, `GET /api/jobs`, `GET /api/insights/career-tip`, `GET /api/health`, `/login`, `/register`, `/reset-password` |
| **`student`** | Apply to jobs, manage own applications & profile (`/profile`), view directory & announcements (cannot author job postings -> `403`) |
| **`alumni`** | Publish & manage own job postings (`requireJobOwnerOrAdmin`), apply to roles, access directory, announcements, and `/profile` |
| **`admin`** | Full platform governance (`/admin`, `/api/admin/*`), role assignment (`PATCH /api/admin/users/:id/role`), user/job moderation, and diagnostic Mailtrap dispatch (`POST /api/admin/test-mail`) |

---

## Outside Services

All external integrations follow the strict **`Controller -> Service -> Provider`** boundary (`backend/src/providers/`) with hard network timeouts and **fail-open** fallbacks so external outages never block core user flows or automated tests:

| External Service | Provider Module | Protocol & Timeout | Fail-Open Fallback Behavior |
| :--- | :--- | :--- | :--- |
| **Mailtrap Transactional SMTP** (Welcome email, 15-min single-use password reset link, Admin test mail) | `backend/src/providers/mailtrap.provider.js` (`mail.service.js`) | SMTP `sandbox.smtp.mailtrap.io:2525` (`connectionTimeout: 5000ms`, `greetingTimeout: 5000ms`, `socketTimeout: 5000ms`) | When `MAIL_USER`/`MAIL_PASS` are unset, `NODE_ENV=test`, or SMTP times out, logs warning non-blockingly and returns `{ mocked: true, accepted }` so registration and tests never fail. |
| **Advice Slip Career Insight API** (`GET /api/insights/career-tip` on `/` showcase & `/profile`) | `backend/src/providers/externalInsight.provider.js` (`insight.service.js`) | HTTPS `GET https://api.adviceslip.com/advice` (`AbortSignal` / `2500ms` timeout) | On timeout, HTTP error, offline network, or `NODE_ENV=test`, immediately serves curated role-aware career & resume guidance (`live: false`, `source: "curated-fallback"`). |

---

## Database & Persistence

Full relational schema, ER diagrams, indexing, and migration rules are documented in **[ddd.md](./ddd.md)**:

- **Engine**: PostgreSQL 16 (`postgres:16-alpine` locally via `docker-compose.yml` with persistent volume `postgres_data`; managed `alumni-hub-db` with SSL in production on Render).
- **Migrations & Seeding**: `backend/src/db/migrate.js` executes transactional SQL migrations (`001_initial_schema.sql`, `002_jobs_and_applications.sql`, `003_users_auth.sql`) tracked in `schema_migrations`; `backend/src/db/seed.js` idempotently seeds baseline members (including admin `tonay@alumni.edu`), announcements, and job postings.
- **Relational Integrity**:
  - `users (1) ───< (N) job_postings` (`ON DELETE CASCADE`)
  - `users (N) >───< (M) job_postings` via `applications` (`UNIQUE (user_id, job_posting_id)` -> HTTP `409 Conflict`).

---

## API & MVC Surface

Interactive documentation for all endpoints is served live at `/api/swagger` (`/api/docs`) and `/api/swagger.json`:

- **Health & Utilities**: `GET /api/health` (`200 OK` when PostgreSQL connected, `503` if disconnected), `GET /hello/:name`, `GET /sum/:num1/:num2`.
- **Auth & Profile**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/auth/profile`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`.
- **Users**: `GET|POST /api/users`, `GET|PUT|PATCH|DELETE /api/users/:id`, MVC view `GET /users`.
- **Jobs**: `GET|POST /api/jobs`, `GET|PUT|DELETE /api/jobs/:id`, `GET|POST /api/users/:userId/jobs`, MVC view `GET /jobs`.
- **Applications**: `GET|POST /api/applications`, `GET|PATCH|DELETE /api/applications/:id`, `GET|POST /api/jobs/:id/applications`, `GET /api/users/:userId/applications`, MVC view `GET /applications`.
- **Announcements**: `GET|POST /api/announcements`, `GET|PUT|PATCH|DELETE /api/announcements/:id`, MVC view `GET /announcements`.
- **Admin & Insights**: `GET /api/admin/users`, `PATCH /api/admin/users/:id/role`, `DELETE /api/admin/users/:id`, `GET /api/admin/jobs`, `DELETE /api/admin/jobs/:id`, `POST /api/admin/test-mail`, `GET /api/insights/career-tip`.

---

## Testing

Run the complete **178-test** PostgreSQL integration and unit suite (`35` suites across `api.test.js`, `auth.test.js`, and `mail.test.js`):

```bash
cd backend
npm test
```

```text
ℹ tests 178
ℹ suites 35
ℹ pass 178
ℹ fail 0
```

---

## CI/CD & Live Deployment

1. **GitHub Actions Gate ([.github/workflows/ci.yml](./.github/workflows/ci.yml))**:
   - Triggered on every `push` and `pull_request` to `main`.
   - Provisions a healthy `postgres:16-alpine` service container, installs dependencies via `npm ci`, and runs all **178** PostgreSQL tests (`cd backend && npm test`).
   - Builds the production `backend/Dockerfile` image, boots the container in `NODE_ENV=production`, and polls `GET /api/health` until HTTP `200` with `"connected": true` is verified.
2. **Render Infrastructure-as-Code ([render.yaml](./render.yaml))**:
   - Provisions `alumni-hub-web` (Node web service, `rootDir: backend`, `startCommand: npm run start:prod`, `healthCheckPath: /api/health`) and `alumni-hub-db` (managed PostgreSQL).
   - Configured with `autoDeployTrigger: checksPass` so Render deploys automatically **only after** GitHub Actions CI passes green.
   - Live production instance: https://alumni-hub-web.onrender.com.
