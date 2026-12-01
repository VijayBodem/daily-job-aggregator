# Daily Job Aggregator & Application Tracker

A full-stack TypeScript monorepo for aggregating software engineering job postings across direct company career portals and Indian/global job boards, scoring them against your resume skills, and tracking your application pipeline.

---

## Project Overview

### Key Features

- **Multi-Source Job Ingestion**:
  - **Direct Company ATS Portals (Zero API Key Required, `isDirectCareerPage = true`)**: Greenhouse, Lever, Ashby, and SmartRecruiters across configurable Indian & product-tech company boards.
  - **Public Remote Boards (Zero API Key Required)**: Arbeitnow and Remotive.
  - **Optional Keyed India & Global Aggregators**:
    - **RapidAPI JSearch (`/search-v2`)**: Unlocks LinkedIn, Naukri, Indeed, Glassdoor, Shine, Foundit, etc.
    - **Adzuna (India)**: Adzuna IN job feed (`max_days_old=30`).
    - **Jooble (India)**: Jooble IN job feed.
- **Deduplication & HTML Cleanup**: Computes a deterministic SHA-256 `jobHash` from normalized `company + title + location` to skip duplicates across sources, and decodes/strips HTML into clean plain text.
- **Skill Matching & Automatic Recalculation**: Compares job titles and plain-text descriptions against `UserProfile.skills` (with boundary-aware regexes and tech aliases like `React.js`, `Node.js`, `Next.js`, `GenAI/LLM`, `CI/CD`) to calculate `matchScore` (`0–100%`), `matchedSkills`, and `missingSkills`. Editing your profile automatically recalculates scores for all stored jobs.
- **API Key Quota Badges & Sync Toggles**: Tracks exact API requests used per keyed provider in PostgreSQL (`ApiProviderConfig`) and lets you toggle individual keys on/off before syncing.
- **Interactive React Dashboard**:
  - **Quick External Portals Bar**: One-click pre-filtered search links for **LinkedIn (Past 24h, India)**, **Naukri (India)**, **Instahyre**, **Wellfound**, and **Cutshort**.
  - **Filters**: Title/company search, Country (`India`, `India + Global Remote`, `Outside India`), Experience Level (`Fresher`, `1 yr`, `2 yrs`, `3+ yrs`, `5+ yrs`), Skill dropdown, Platform (`All`, `LinkedIn`, `Naukri`, `Direct Career (ATS)`, `Indeed / Other`), plus quick pills (`Posted Last 24h`, `Direct Career Page Only`, `Match >= 60%`, `India`, `Remote`, `Hyderabad`, `Bengaluru`).
  - **Apply Confirmation Flow**: Clicking **Apply ↗** opens the external posting in a new tab and prompts **`Did you apply? (Yes / No)`** before marking the job as `APPLIED` and archiving a `jdSnapshot`.
  - **Applied & Pipeline Tab**: Shows pipeline stats (`Applied Today`, `Total Applied`, `Interviewing`, `Conversion Rate`), status dropdowns (`SAVED`, `APPLIED`, `INTERVIEWING`, `REJECTED`, `OFFER`), editable referral contact & notes, a **View Saved JD Snapshot** modal, and a one-click **Copy Referral Note** generator for LinkedIn outreach.
  - **Dark / Light Theme**: Persisted theme toggle in the header.

### Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 7, Tailwind CSS v4, Lucide Icons |
| **Backend API** | Node.js, Express 5, TypeScript (`tsx` in dev, `tsc` in prod) |
| **Database & ORM** | PostgreSQL 16 (local Docker or Neon Cloud), Prisma 6 |
| **Shared Package** | `@job-aggregator/shared` (DTOs & normalization helpers) |
| **Testing** | Node.js built-in test runner (`node:test`) executed via `tsx --test` |

---

## Prerequisites

Make sure the following are installed on your machine:

- **Node.js** `>= 20.x` (tested on `v24.18.0`)
- **npm** `>= 10.x` (ships with Node; project uses npm workspaces)
- **PostgreSQL** — choose one:
  - **Docker Desktop** (recommended for local development via `docker-compose.yml`), **or**
  - Local PostgreSQL 16+ installation, **or**
  - A cloud PostgreSQL database such as **Neon** (`neon.tech`)

---

## Folder Structure

```text
Job-Aggregator/
├── .env.example                      # Template for all required & optional env variables
├── .gitignore
├── docker-compose.yml                # Local PostgreSQL 16 service ("jobtracker" DB)
├── package.json                      # Root npm workspace scripts & shared tooling
├── prisma.config.ts                  # Prisma 6 config (schema, migrations, seed command)
├── tsconfig.base.json                # Shared TypeScript compiler baseline
├── prisma/
│   ├── schema.prisma                 # Job, Application, UserProfile, ApiProviderConfig models
│   ├── seed.ts                       # Idempotent UserProfile seed script
│   └── migrations/                   # Versioned PostgreSQL migrations
├── packages/
│   └── shared/                       # @job-aggregator/shared
│       ├── package.json
│       ├── tsconfig.json
│       └── src/index.ts              # Shared DTO types, status enums, normalizeJobField
└── apps/
    ├── api/                          # @job-aggregator/api (Express + Prisma backend)
    │   ├── package.json
    │   ├── tsconfig.json
    │   └── src/
    │       ├── env.ts                # Loads monorepo root .env when run as workspace
    │       ├── index.ts              # Express app entrypoint (port 4000)
    │       ├── lib/
    │       │   ├── hash.ts           # Deterministic SHA-256 jobHash helper
    │       │   ├── prisma.ts         # PrismaClient singleton
    │       │   └── jobs/
    │       │       ├── __tests__/jobs.test.ts
    │       │       ├── fetchers/     # Greenhouse, Lever, Ashby, SmartRecruiters,
    │       │       │                 # Arbeitnow, Remotive, JSearch, Adzuna, Jooble
    │       │       ├── html.ts       # HTML entity decoder & tag stripper
    │       │       ├── index.ts      # Service barrel exports
    │       │       ├── ingest.ts     # ingestJobs() orchestrator & deduplicator
    │       │       ├── matcher.ts    # Boundary-aware skill & alias matcher
    │       │       ├── providers.ts  # Keyed API usage tracking & toggle state
    │       │       ├── recalculate.ts# Recalculates match scores on profile updates
    │       │       ├── relevance.ts  # Software engineering role filter
    │       │       └── types.ts      # Internal ingestion types
    │       └── routes/
    │           ├── applications.ts   # /api/applications CRUD
    │           ├── jobs.ts           # /api/jobs, /api/jobs/sync, /api/jobs/providers
    │           └── profile.ts        # /api/profile GET/PUT + score recalculation
    └── web/                          # @job-aggregator/web (React + Vite + Tailwind UI)
        ├── index.html
        ├── package.json
        ├── tsconfig.json
        ├── vite.config.ts            # Proxies /api -> VITE_API_URL in development
        └── src/
            ├── App.tsx               # Main layout, tabs, filters, state coordination
            ├── api.ts                # Typed frontend API client
            ├── index.css             # Tailwind CSS v4 + class-based dark mode
            ├── main.tsx
            ├── types.ts              # Frontend filter & sync types
            ├── vite-env.d.ts
            ├── components/
            │   ├── ApiKeyControls.tsx
            │   ├── ApplicationsView.tsx
            │   ├── ApplyActionControl.tsx
            │   ├── CopyReferralButton.tsx
            │   ├── JdSnapshotModal.tsx
            │   ├── JobCard.tsx
            │   ├── JobDrawer.tsx
            │   ├── ProfileSettingsModal.tsx
            │   ├── QuickPortalsBar.tsx
            │   └── TopFilterBar.tsx
            └── utils/
                ├── country.ts        # India / Global Remote / Outside India matching
                ├── country.test.ts
                ├── experience.ts     # Experience years/seniority parser & filter
                ├── experience.test.ts
                └── referral.ts       # Pre-filled LinkedIn referral message builder
```

---

## Fresh Clone Setup & Running Locally

Follow these steps in order after cloning the repository:

### 1. Clone and Install Dependencies

```bash
git clone <your-repository-url>
cd Job-Aggregator
npm install
```

### 2. Create and Configure `.env`

Copy `.env.example` to `.env` in the repository root:

```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Generate a random `CRON_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

Edit `.env`:
- Set `DATABASE_URL` (keep the default `postgresql://postgres:postgres@localhost:5432/jobtracker?schema=public` if using the included `docker-compose.yml`, or paste your Neon/local PostgreSQL URL).
- Set `CRON_SECRET` to your generated secret.
- Set `VITE_CRON_SECRET` to the same secret if you want one-click **Sync New Jobs** in local dev without entering the secret manually (leave `VITE_CRON_SECRET` unset in public deployments).
- Optionally add `RAPIDAPI_KEY`, `ADZUNA_APP_ID` + `ADZUNA_APP_KEY`, and/or `JOOBLE_API_KEY` (see [Optional Aggregator Keys](#optional-aggregator-api-keys) below).

### 3. Start PostgreSQL

**Option A — Docker (Recommended locally):**

Ensure Docker Desktop is running, then start the database container:

```bash
docker compose up -d
```

**Option B — Local PostgreSQL or Cloud (Neon):**

Ensure your PostgreSQL server is running and the `jobtracker` database exists (or use your Neon connection string with `?sslmode=require` in `.env`).

### 4. Generate Prisma Client, Apply Migrations, and Seed Data

```bash
npm run db:generate
npx prisma migrate deploy
npm run db:seed
```

> **Note:** Use `npx prisma migrate deploy` on a fresh clone to apply the checked-in migrations (`prisma/migrations/`). If you are using a cloud database without shadow DB permissions and need to sync schema changes without migrations, use `npm run db:push` instead.

### 5. Build Shared Package & Start Development Servers

Build `@job-aggregator/shared` (so workspace imports resolve cleanly) and launch both the API (`:4000`) and Vite React UI (`:5173`):

```bash
npm run build -w @job-aggregator/shared
npm run dev
```

Open **http://localhost:5173** in your browser.

### 6. Trigger Your First Job Sync

- **From the UI**: Click **Sync New Jobs** in the top filter bar.
- **From the CLI**:

```bash
# macOS / Linux
curl -X POST http://localhost:4000/api/jobs/sync \
  -H "x-cron-secret: YOUR_CRON_SECRET"
```

```powershell
# Windows PowerShell
Invoke-RestMethod -Method Post -Uri "http://localhost:4000/api/jobs/sync" `
  -Headers @{ "x-cron-secret" = "YOUR_CRON_SECRET" }
```

---

## Environment Configuration

All environment variables live in the root `.env` file (see [.env.example](file:///c:/Users/Vijay/Desktop/Job-Aggregator/.env.example)):

| Variable | Required | Default / Example | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | **Yes** | `postgresql://postgres:postgres@localhost:5432/jobtracker?schema=public` | PostgreSQL connection string used by Prisma |
| `PORT` | No | `4000` | Express API server port |
| `CRON_SECRET` | **Yes** | `<48-char hex>` | Protects `POST /api/jobs/sync` via `x-cron-secret` or `Authorization: Bearer` header |
| `VITE_CRON_SECRET` | No | `""` | Auto-populates `x-cron-secret` when clicking **Sync New Jobs** in local dev; if omitted, the UI prompts for the secret |
| `VITE_API_URL` | No | `http://localhost:4000` | Backend API target used by the Vite dev proxy (`apps/web/vite.config.ts`) |
| `RAPIDAPI_KEY` | No | `""` | RapidAPI key for JSearch (LinkedIn, Naukri, Indeed, Glassdoor). Skipped cleanly if empty |
| `RAPIDAPI_HOST` | No | `jsearch.p.rapidapi.com` | Override RapidAPI host if using a different JSearch variant |
| `RAPIDAPI_JSEARCH_PATH` | No | `/search-v2` | Endpoint path on the RapidAPI JSearch host |
| `JSEARCH_COUNTRY` | No | `in` | Country parameter passed to JSearch |
| `JSEARCH_DATE_POSTED` | No | `month` | Recency filter (`today`, `3days`, `week`, `month`) |
| `JSEARCH_NUM_PAGES` | No | `2` | Pages per JSearch query (`10` results/page) |
| `ADZUNA_APP_ID` | No | `""` | Adzuna India Application ID |
| `ADZUNA_APP_KEY` | No | `""` | Adzuna India Application Key |
| `JOOBLE_API_KEY` | No | `""` | Jooble India API Key |
| `GREENHOUSE_BOARD_TOKENS` | No | `razorpay,groww,zepto,...` | Comma-separated Greenhouse board slugs |
| `LEVER_BOARD_TOKENS` | No | `cred,meesho,atlassian,...` | Comma-separated Lever board slugs |
| `ASHBY_BOARD_TOKENS` | No | `postman,linear,vercel,...` | Comma-separated Ashby board slugs |
| `SMARTRECRUITERS_BOARD_TOKENS` | No | `Freshworks,Sprinklr,...` | Comma-separated SmartRecruiters company IDs |

### Optional Aggregator API Keys

Any missing key is skipped cleanly without failing the sync:

1. **RapidAPI JSearch (`RAPIDAPI_KEY`)**: Sign up at [rapidapi.com](https://rapidapi.com), open **JSearch** (`letscrape-6bRBa3QguO5/api/jsearch`), subscribe to the free **Basic** plan, and copy `X-RapidAPI-Key` (verify the endpoint shows `/search-v2` and host `jsearch.p.rapidapi.com`).
2. **Adzuna (`ADZUNA_APP_ID`, `ADZUNA_APP_KEY`)**: Register at [developer.adzuna.com](https://developer.adzuna.com) for India (`in`) job feeds. *(Note: New Adzuna apps start with 25 free test calls in Pending Activation; you can toggle Adzuna off in the UI once exhausted.)*
3. **Jooble (`JOOBLE_API_KEY`)**: Request a free key at [jooble.org/api/about](https://jooble.org/api/about).

---

## Available Scripts

### Root Commands (`package.json`)

| Command | Description |
| --- | --- |
| `npm run dev` | Runs `@job-aggregator/api` (`:4000`) and `@job-aggregator/web` (`:5173`) concurrently |
| `npm run build` | Builds `@job-aggregator/shared`, `@job-aggregator/api`, and `@job-aggregator/web` in order |
| `npm run typecheck` | Runs `tsc --noEmit` across all three workspaces |
| `npm run db:generate` | Generates Prisma Client into `node_modules/@prisma/client` |
| `npm run db:migrate` | Runs `prisma migrate dev` (for creating/applying new schema migrations) |
| `npm run db:push` | Pushes `prisma/schema.prisma` directly without migration history |
| `npm run db:seed` | Executes `prisma/seed.ts` via `tsx` to populate `UserProfile` |
| `npm run db:studio` | Opens Prisma Studio to inspect PostgreSQL tables |

### Workspace-Specific Commands

| Command | Description |
| --- | --- |
| `npm run test -w @job-aggregator/api` | Runs backend unit tests (`apps/api/src/lib/jobs/__tests__/jobs.test.ts`) |
| `npm run start -w @job-aggregator/api` | Starts the compiled Express API (`node dist/index.js`) |
| `npm run preview -w @job-aggregator/web` | Previews the built Vite production bundle locally |

---

## API Endpoints Reference

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check (`{ "status": "ok" }`) |
| `GET` | `/api/jobs` | Public | Lists ingested jobs ordered by `matchScore` desc, `postedAt` desc (supports `?source=`, `?workMode=`, `?limit=2000`) |
| `POST` | `/api/jobs/sync` | `x-cron-secret` or `Bearer` | Runs `ingestJobs()`. Accepts optional JSON `{ includeJSearch, includeAdzuna, includeJooble, ... }` overrides |
| `GET` | `/api/jobs/providers` | Public | Returns quota usage, configuration status, and toggle state for `jsearch`, `adzuna`, `jooble` |
| `PATCH` | `/api/jobs/providers/:provider` | Public | Updates `{ enabled, requestLimit, resetUsage }` for a keyed provider |
| `GET` | `/api/applications` | Public | Lists all tracked applications with joined `job` |
| `POST` | `/api/applications` | Public | Upserts an application record (`jobId`, `status`, `appliedAt`, `jdSnapshot`, `notes`, `referralContact`) |
| `PATCH` | `/api/applications/:id` | Public | Updates `status`, `notes`, or `referralContact` on an existing application |
| `GET` | `/api/profile` | Public | Returns the seeded `UserProfile` |
| `PUT` | `/api/profile` | Public | Updates `skills`, `targetRoles`, and `preferredLocations`, then automatically recalculates match scores for all existing jobs |

---

## Build & Testing Instructions

Run all typechecks, production builds, and unit tests before deploying:

```bash
# 1. Regenerate Prisma Client (required on fresh install or schema changes)
npm run db:generate

# 2. Typecheck all workspaces
npm run typecheck

# 3. Full production build (shared + api + web)
npm run build

# 4. Run backend ingestion, matching, recalculation, and provider toggle tests
npm run test -w @job-aggregator/api

# 5. Run frontend country & experience filter unit tests
npx tsx --test apps/web/src/utils/country.test.ts apps/web/src/utils/experience.test.ts
```

---

## Deployment Guide

Because the frontend uses relative `/api/*` requests (`fetch("/api/jobs")`), production deployments should route `/api/*` traffic to the Express backend (`@job-aggregator/api`) and serve the static Vite bundle (`apps/web/dist`) at `/`.

### Option A: Managed Cloud (Neon + Render/Railway + Vercel/Netlify)

1. **PostgreSQL (Neon)**:
   - Create a project on [neon.tech](https://neon.tech) and copy the connection string (`?sslmode=require`).
   - Apply migrations and seed once from your terminal using the Neon `DATABASE_URL`:
     ```bash
     npx prisma migrate deploy
     npm run db:seed
     ```
2. **Backend API (`apps/api` on Render, Railway, or Fly.io)**:
   - **Build Command**: `npm install && npm run db:generate && npm run build -w @job-aggregator/shared && npm run build -w @job-aggregator/api`
   - **Start Command**: `npm run start -w @job-aggregator/api`
   - **Environment Variables**: `NODE_ENV=production`, `PORT=4000`, `DATABASE_URL=<neon-url>`, `CRON_SECRET=<strong-random-secret>`, plus any optional `RAPIDAPI_KEY`, `ADZUNA_*`, `JOOBLE_API_KEY`.
3. **Frontend (`apps/web` on Vercel or Netlify)**:
   - **Build Command**: `npm install && npm run build -w @job-aggregator/shared && npm run build -w @job-aggregator/web`
   - **Output Directory**: `apps/web/dist`
   - **Important**: Omit `VITE_CRON_SECRET` from public frontend builds so `CRON_SECRET` is not bundled into client JavaScript (the UI will prompt you for `CRON_SECRET` when you click **Sync New Jobs**).
   - **API Rewrite**: Add a rewrite rule on Vercel (`vercel.json`) or Netlify (`_redirects`) so `/api/:path*` proxies to your deployed API URL (`https://your-api.onrender.com/api/:path*`).
4. **Automated Daily Sync (GitHub Actions / External Cron)**:
   - Schedule a daily HTTP `POST` to `https://your-api.onrender.com/api/jobs/sync` with header `x-cron-secret: <CRON_SECRET>`.

### Option B: Self-Hosted VPS (Ubuntu / Docker + Nginx)

1. Provision PostgreSQL (via `docker compose up -d` or managed Postgres) and configure `.env` with production `DATABASE_URL` and `CRON_SECRET` (leaving `VITE_CRON_SECRET` blank).
2. Install, migrate, seed, and build:
   ```bash
   npm ci
   npm run db:generate
   npx prisma migrate deploy
   npm run db:seed
   npm run build
   ```
3. Run the API as a persistent process (e.g., `pm2` or `systemd`):
   ```bash
   NODE_ENV=production npm run start -w @job-aggregator/api
   ```
4. Configure **Nginx** to serve `apps/web/dist/` at `/` (with `try_files $uri /index.html;`) and reverse-proxy `/api/` to `http://127.0.0.1:4000`.
5. Optional daily cron (`crontab -e`) at 8:00 AM IST:
   ```cron
   30 2 * * * curl -fsS -X POST http://127.0.0.1:4000/api/jobs/sync -H "x-cron-secret: YOUR_CRON_SECRET" > /dev/null
   ```

---

## Troubleshooting

- **`Error: P1001: Can't reach database server at localhost:5432`**:
  Ensure Docker Desktop is running and execute `docker compose up -d` (or verify `DATABASE_URL` in `.env` points to a running local/Neon PostgreSQL instance).
- **`POST /api/jobs/sync` returns `401 Unauthorized`**:
  Check that `CRON_SECRET` in `.env` matches the `x-cron-secret` header (and `VITE_CRON_SECRET` in local dev), then restart `npm run dev` so the API reloads `.env`.
- **RapidAPI JSearch returns `403` or `404`**:
  Confirm you clicked **Subscribe -> Basic (\$0/month)** on `rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch` for the same RapidAPI App whose key is in `.env`, and verify `RAPIDAPI_HOST="jsearch.p.rapidapi.com"` and `RAPIDAPI_JSEARCH_PATH="/search-v2"`.
- **No jobs appear when clicking a Platform pill (e.g., LinkedIn / Naukri)**:
  Ensure **Direct Career Page Only** and **Posted Last 24h** are toggled off (direct ATS filter excludes aggregator boards), and check the **Quick External Portals** bar at the top for direct one-click searches on login-walled sites.
