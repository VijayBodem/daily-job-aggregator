# Daily Job Aggregator & Application Tracker

A full-stack TypeScript monorepo for aggregating software engineering job postings from direct company ATS career portals and Indian/global job boards, scoring them against your resume skills, and managing your entire application pipeline from discovery through offer.

---

## Table of Contents

- [Project Overview](#project-overview)
- [System Architecture](#system-architecture)
- [Database Schema & Data Model](#database-schema--data-model)
- [End-to-End Workflows](#end-to-end-workflows)
- [Important Modules & Component Interactions](#important-modules--component-interactions)
- [Folder Structure](#folder-structure)
- [Prerequisites](#prerequisites)
- [Fresh Clone Setup & Running Locally](#fresh-clone-setup--running-locally)
- [Environment Configuration](#environment-configuration)
- [Available Scripts](#available-scripts)
- [API Endpoints Reference](#api-endpoints-reference)
- [Build & Testing Instructions](#build--testing-instructions)
- [Deployment Guide (Free Tier)](#deployment-guide-free-tier)
- [Troubleshooting](#troubleshooting)

---

## Project Overview

### Key Capabilities

- **Multi-Source Job Ingestion**:
  - **Direct Company ATS Portals (Zero API Key Required, `isDirectCareerPage = true`)**: Greenhouse, Lever, Ashby, and SmartRecruiters across configurable Indian and global product-tech company boards.
  - **Public Remote Boards (Zero API Key Required)**: Arbeitnow and Remotive.
  - **Optional Keyed India & Global Aggregators**:
    - **RapidAPI JSearch (`/search-v2`)**: LinkedIn, Naukri, Indeed, Glassdoor, Shine, Foundit, etc.
    - **Adzuna (India)**: Adzuna IN job feed (`max_days_old=30`).
    - **Jooble (India)**: Jooble IN job feed.
- **Deterministic Deduplication & Clean Descriptions**: Computes a SHA-256 `jobHash` from normalized `company + title + location` to prevent duplicate entries across sources, and decodes/strips HTML (including double-encoded Greenhouse markup) into clean plain text.
- **Profile-Driven Skill Matching & Auto-Recalculation**: Compares job titles and plain-text descriptions against `UserProfile.skills` using boundary-aware regexes and tech aliases (`React.js`, `Node.js`, `Next.js`, `Express.js`, `Material UI`, `GenAI/LLM`, `CI/CD`, etc.) to calculate `matchScore` (`0–100%`), `matchedSkills`, and `missingSkills`. Editing skills in the UI automatically recalculates match scores across all existing jobs.
- **API Key Quota Tracking & Sync Toggles**: Persists per-provider request counts (`ApiProviderConfig`) in PostgreSQL and lets you enable/disable individual keyed providers right from the UI before syncing.
- **Interactive React Dashboard**:
  - **Quick External Portals Bar**: One-click pre-filtered search links for **LinkedIn (Past 24h, India)**, **Naukri (India)**, **Instahyre**, **Wellfound**, and **Cutshort**.
  - **Multi-Axis Filtering**: Title/company search, Country (`India`, `India + Global Remote`, `Outside India`), Experience Level (`Fresher`, `1 yr`, `2 yrs`, `3+ yrs`, `5+ yrs`), Skill dropdown, Platform (`All`, `LinkedIn`, `Naukri`, `Direct Career (ATS)`, `Indeed / Other`), plus quick toggle pills (`Posted Last 24h`, `Direct Career Page Only`, `Match >= 60%`, `India`, `Remote`, `Hyderabad`, `Bengaluru`).
  - **Apply Confirmation Flow**: Clicking **Apply ↗** opens the external posting in a new tab and asks **`Did you apply? (Yes / No)`** before creating an `APPLIED` record and storing a `jdSnapshot`.
  - **Applied & Pipeline Tracker**: Displays pipeline metrics (`Applied Today`, `Total Applied`, `Interviewing`, `Conversion Rate`), status progression (`SAVED`, `APPLIED`, `INTERVIEWING`, `REJECTED`, `OFFER`), editable notes and referral contacts, a **View Saved JD Snapshot** modal, and a one-click **Copy Referral Note** LinkedIn outreach generator.
  - **Dark / Light Theme**: Persisted theme switcher in the header.

### Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend (`@job-aggregator/web`)** | React 19, TypeScript, Vite 7, Tailwind CSS v4, Lucide Icons |
| **Backend API (`@job-aggregator/api`)** | Node.js, Express 5, TypeScript (`tsx` in dev, `tsc` in prod) |
| **Shared Types (`@job-aggregator/shared`)** | TypeScript DTOs, status constants, field normalization |
| **Database & ORM** | PostgreSQL 16 (local Docker or Neon Cloud), Prisma 6 |
| **Testing** | Node.js built-in test runner (`node:test`) via `tsx --test` |

---

## System Architecture

The repository is structured as an **npm workspaces monorepo** with three packages (`apps/web`, `apps/api`, `packages/shared`) and a shared root Prisma layer (`prisma/`):

```mermaid
flowchart LR
  User["User Browser (React 19 + Tailwind v4)"] -->|"HTTP /api/*"| ViteProxy["Vite Dev Proxy / Reverse Proxy"]
  ViteProxy --> API["Express 5 API (:4000)"]

  Shared["packages/shared (DTOs & Helpers)"] -.->|"Typed Contracts"| User
  Shared -.->|"Typed Contracts"| API

  API -->|"GET/PUT /api/profile"| ProfileSvc["Profile & Recalculator"]
  API -->|"GET/POST/PATCH /api/applications"| AppSvc["Pipeline Tracker Routes"]
  API -->|"POST /api/jobs/sync (CRON_SECRET)"| Ingest["ingestJobs() Orchestrator"]

  Ingest --> Fetchers["9 Modular Fetchers"]
  Fetchers --> ATS["Direct ATS: Greenhouse, Lever, Ashby, SmartRecruiters"]
  Fetchers --> Free["Free Boards: Arbeitnow, Remotive"]
  Fetchers --> Keyed["Keyed India/Global: JSearch, Adzuna, Jooble"]

  Ingest --> Relevance["isRelevantSoftwareRole()"]
  Relevance --> Cleaner["stripHtml() + computeJobHash()"]
  Cleaner --> Matcher["matchJobSkills()"]

  Matcher -->|"Prisma ORM"| DB["PostgreSQL 16 (Job, Application, UserProfile, ApiProviderConfig)"]
  ProfileSvc -->|"recalculateAllJobMatches()"| DB
  AppSvc -->|"Prisma ORM"| DB
```

### Architectural Highlights

1. **Shared Contract Package (`packages/shared`)**: Prevents drift between backend JSON payloads and React UI components by centralizing `JobDTO`, `ApplicationDTO`, `UserProfileDTO`, `ApiProviderStatusDTO`, `IngestSummary`, `ProfileUpdateResponse`, and `normalizeJobField()`.
2. **Environment Isolation (`apps/api/src/env.ts` + `apps/web/vite.config.ts`)**: Because npm workspace scripts execute inside each package folder (`apps/api` or `apps/web`), both workspaces explicitly resolve the monorepo root `.env` file (`../../../.env` in Node and `envDir: "../.."` in Vite).
3. **Resilient Fan-Out Ingestion**: Zero-key ATS fetchers isolate per-company `404` or timeout errors via `Promise.allSettled`, while keyed fetchers skip gracefully when keys are absent or toggled off in PostgreSQL.
4. **Client-Side Interactive Filtering**: The API returns up to `2,000` scored jobs (`GET /api/jobs?limit=2000`), enabling instant zero-latency filtering across Country, Experience, Platform, Skill, Location, Search, and Match thresholds in React without round-trip lag.

---

## Database Schema & Data Model

Defined in [`prisma/schema.prisma`](./prisma/schema.prisma) and managed with Prisma migrations (`prisma/migrations/`):

```mermaid
erDiagram
  Job ||--o| Application : "tracks (1:1)"
  Job {
    uuid id PK
    string externalId
    string source
    string jobHash UK
    string title
    string company
    string location
    string workMode
    string applyUrl
    boolean isDirectCareerPage
    text description
    string[] matchedSkills
    string[] missingSkills
    int matchScore
    datetime postedAt
    datetime fetchedAt
  }
  Application {
    uuid id PK
    uuid jobId FK
    enum status
    datetime appliedAt
    text jdSnapshot
    text notes
    string referralContact
  }
  UserProfile {
    uuid id PK
    string[] targetRoles
    string[] skills
    string[] preferredLocations
  }
  ApiProviderConfig {
    uuid id PK
    string provider UK
    boolean enabled
    int requestsUsed
    int requestLimit
    datetime lastUsedAt
    string lastError
    datetime updatedAt
  }
```

- **`Job`**: Stores normalized postings deduplicated by `jobHash` (`SHA-256` of `company|title|location`), indexed on `source`, `postedAt`, and `matchScore`.
- **`Application`**: 1:1 relation to `Job` (`onDelete: Cascade`), capturing `ApplicationStatus` (`SAVED`, `APPLIED`, `INTERVIEWING`, `REJECTED`, `OFFER`), `appliedAt`, an immutable `jdSnapshot` copy of the original description, `notes`, and `referralContact`.
- **`UserProfile`**: Stores your target roles, skills, and preferred locations used during sync and profile recalculation.
- **`ApiProviderConfig`**: Persists toggle state (`enabled`), quota ceiling (`requestLimit`), and cumulative `requestsUsed` for `jsearch`, `adzuna`, and `jooble`.

---

## End-to-End Workflows

### 1. Job Sync & Ingestion Workflow (`POST /api/jobs/sync`)

```mermaid
sequenceDiagram
  participant Caller as "UI / Cron Trigger"
  participant Route as "POST /api/jobs/sync"
  participant Ingest as "ingestJobs()"
  participant Fetchers as "ATS + Aggregator Fetchers"
  participant DB as "PostgreSQL"

  Caller->>Route: POST /api/jobs/sync (x-cron-secret + toggle options)
  Route->>Route: timingSafeEqual(CRON_SECRET)
  Route->>Ingest: ingestJobs(options)
  Ingest->>DB: Load UserProfile + ApiProviderConfig toggles
  Ingest->>Fetchers: Run enabled fetchers concurrently
  Fetchers-->>Ingest: RawFetchedJob[] + requestsMade + per-source errors
  Ingest->>DB: recordProviderUsage(provider, requestsMade, lastError)
  Ingest->>Ingest: isRelevantSoftwareRole() -> stripHtml() -> computeJobHash() -> matchJobSkills()
  Ingest->>DB: prisma.job.createMany({ skipDuplicates: true })
  Ingest-->>Caller: IngestSummary (fetched, relevant, inserted, duplicatesSkipped)
```

### 2. Browsing, Filtering & Apply Confirmation Flow

1. **Initial Load**: `App.tsx` calls `fetchJobs()`, `fetchApplications()`, `fetchProfile()`, and `fetchProviders()` concurrently via [`apps/web/src/api.ts`](./apps/web/src/api.ts).
2. **Multi-Axis Filtering**: `filteredJobs` in `App.tsx` applies search, `Posted Last 24h`, `Direct Career Page Only`, `Match >= 60%`, location pills (`Remote`, `Hyderabad`, `Bengaluru`), skill tag, platform (`All`, `LinkedIn`, `Naukri`, `Direct Career (ATS)`, `Indeed / Other`), country (`matchesCountryFilter`), and experience level (`matchesExperienceFilter`).
3. **Apply Confirmation**:
   - Clicking **Apply ↗** in `ApplyActionControl` opens `job.applyUrl` in a new tab (`target="_blank" rel="noopener noreferrer"`) and sets `pendingApplyJobIds[job.id] = true`.
   - The card switches to **`Did you apply? [Yes] [No]`**.
   - Clicking **Yes** calls `POST /api/applications` with `{ jobId, status: "APPLIED", appliedAt, jdSnapshot: job.description }`, marks the card **Applied ✓**, and updates the **Applied & Pipeline** tab. Clicking **No** clears the prompt without creating a record.

### 3. Profile Update & Automatic Score Recalculation

1. Clicking **Profile Settings** opens `ProfileSettingsModal`, allowing you to add or remove `skills`, `targetRoles`, and `preferredLocations`.
2. Submitting calls `PUT /api/profile` in [`apps/api/src/routes/profile.ts`](./apps/api/src/routes/profile.ts), which sanitizes/deduplicates the lists, persists `UserProfile`, and invokes `recalculateAllJobMatches(profile.skills)`.
3. [`recalculate.ts`](./apps/api/src/lib/jobs/recalculate.ts) re-runs `matchJobSkills()` over stored jobs and updates only changed rows in `$transaction` batches of `50`, returning `recalculatedJobsCount` so the frontend immediately refreshes the rescored feed.

---

## Important Modules & Component Interactions

### Backend (`apps/api/src/`)

| Module | Responsibility & Interaction |
| --- | --- |
| [`env.ts`](./apps/api/src/env.ts) & [`index.ts`](./apps/api/src/index.ts) | Loads root `.env` before Prisma initializes, mounts CORS/JSON middleware, `/api/health`, `/api/jobs`, `/api/applications`, `/api/profile`, and global error handling. |
| [`lib/prisma.ts`](./apps/api/src/lib/prisma.ts) | Exports a hot-reload-safe `PrismaClient` singleton on `globalThis`. |
| [`lib/hash.ts`](./apps/api/src/lib/hash.ts) | Computes deterministic SHA-256 `jobHash` using `normalizeJobField()` from `@job-aggregator/shared`. |
| [`lib/jobs/fetchers/`](./apps/api/src/lib/jobs/fetchers/index.ts) | Modular fetchers sharing [`http.ts`](./apps/api/src/lib/jobs/fetchers/http.ts) (`fetchJson`, `fetchBoardsInParallel`, `inferWorkMode`) and [`config.ts`](./apps/api/src/lib/jobs/fetchers/config.ts) (company tokens & env overrides). Includes `greenhouse.ts`, `lever.ts`, `ashby.ts`, `smartrecruiters.ts`, `arbeitnow.ts`, `remotive.ts`, `jsearch.ts`, `adzuna.ts`, and `jooble.ts`. |
| [`lib/jobs/relevance.ts`](./apps/api/src/lib/jobs/relevance.ts) | Filters incoming roles against engineering title patterns and `UserProfile.targetRoles` while excluding non-engineering roles (Sales, HR, Legal, Mechanical, Interns). |
| [`lib/jobs/html.ts`](./apps/api/src/lib/jobs/html.ts) | Decodes HTML entities (twice to handle Greenhouse double-encoding), preserves line/list breaks, strips inline and block HTML tags, and normalizes whitespace. |
| [`lib/jobs/matcher.ts`](./apps/api/src/lib/jobs/matcher.ts) | Performs case-insensitive lookaround boundary matching with tech aliases (`SKILL_ALIASES`) and English false-positive guards (e.g., `Go` vs `"go to"`, `Java` vs `JavaScript`), computing `matchScore`, `matchedSkills`, and `missingSkills`. |
| [`lib/jobs/providers.ts`](./apps/api/src/lib/jobs/providers.ts) | Manages `ApiProviderConfig` rows, configured env-key detection, toggle persistence, and atomic `requestsUsed` increments. |
| [`lib/jobs/ingest.ts`](./apps/api/src/lib/jobs/ingest.ts) | Orchestrates profile loading, provider toggle resolution, parallel fetching, filtering, cleaning, hashing, scoring, batch deduplication, and `createMany({ skipDuplicates: true })`. |
| [`lib/jobs/recalculate.ts`](./apps/api/src/lib/jobs/recalculate.ts) | Diffs and updates existing `Job` rows in transaction batches when `UserProfile.skills` changes. |
| [`routes/jobs.ts`](./apps/api/src/routes/jobs.ts) | Handles `GET /api/jobs`, `POST /api/jobs/sync` (protected via `timingSafeEqual` against `CRON_SECRET`), `GET /api/jobs/providers`, and `PATCH /api/jobs/providers/:provider`. |
| [`routes/applications.ts`](./apps/api/src/routes/applications.ts) | Handles `GET /api/applications`, `POST /api/applications` (upserts by `jobId` with `jdSnapshot`), and `PATCH /api/applications/:id`. |
| [`routes/profile.ts`](./apps/api/src/routes/profile.ts) | Handles `GET /api/profile` and `PUT /api/profile` (triggers `recalculateAllJobMatches`). |

### Frontend (`apps/web/src/`)

| Module | Responsibility & Interaction |
| --- | --- |
| [`App.tsx`](./apps/web/src/App.tsx) & [`api.ts`](./apps/web/src/api.ts) | Coordinates API calls, theme state (`dark`/`light`), active tab (`Job Feed` vs `Applied & Pipeline`), multi-axis filters, sync toggles, and optimistic/confirmed state updates. |
| [`components/QuickPortalsBar.tsx`](./apps/web/src/components/QuickPortalsBar.tsx) | Renders one-click pre-filtered links for LinkedIn (Past 24h, India), Naukri (India), Instahyre, Wellfound, and Cutshort. |
| [`components/TopFilterBar.tsx`](./apps/web/src/components/TopFilterBar.tsx) & [`components/ApiKeyControls.tsx`](./apps/web/src/components/ApiKeyControls.tsx) | Renders search, Country/Experience/Skill dropdowns, quick toggle pills, Platform filter row, **Sync New Jobs** button (with `401` secret prompt fallback), and per-provider quota badges + switches. |
| [`components/JobCard.tsx`](./apps/web/src/components/JobCard.tsx), [`JobDrawer.tsx`](./apps/web/src/components/JobDrawer.tsx) & [`ApplyActionControl.tsx`](./apps/web/src/components/ApplyActionControl.tsx) | Displays company, source badges, location/work mode, parsed experience badge, match % pill, matched/missing skill chips, slide-over JD drawer, and shared `Did you apply? (Yes / No)` control. |
| [`components/ApplicationsView.tsx`](./apps/web/src/components/ApplicationsView.tsx) & [`JdSnapshotModal.tsx`](./apps/web/src/components/JdSnapshotModal.tsx) | Renders pipeline stats (`Applied Today`, `Total Applied`, `Interviewing`, `Conversion Rate`), status filters, inline notes/referral contact editors, and archived JD snapshot viewer. |
| [`components/ProfileSettingsModal.tsx`](./apps/web/src/components/ProfileSettingsModal.tsx) & [`CopyReferralButton.tsx`](./apps/web/src/components/CopyReferralButton.tsx) | Tag editor for skills/target roles/preferred locations triggering score recalculation, plus one-click LinkedIn referral message clipboard copy. |
| [`utils/country.ts`](./apps/web/src/utils/country.ts), [`utils/experience.ts`](./apps/web/src/utils/experience.ts) & [`utils/referral.ts`](./apps/web/src/utils/referral.ts) | Pure client utilities for India/Global Remote matching, JD experience-range parsing, and LinkedIn referral note formatting. |

---

## Folder Structure

```text
Job-Aggregator/
├── .env.example                      # Template for all required & optional env variables
├── .gitignore                        # Excludes node_modules, dist, build, .env, logs
├── README.md                         # Project documentation
├── docker-compose.yml                # Local PostgreSQL 16 service ("jobtracker" DB)
├── package.json                      # Root npm workspace scripts & Prisma/TS tooling
├── prisma.config.ts                  # Prisma 6 config (schema path, migrations, seed command)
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
    │       ├── env.ts
    │       ├── index.ts
    │       ├── lib/
    │       │   ├── hash.ts
    │       │   ├── prisma.ts
    │       │   └── jobs/
    │       │       ├── __tests__/jobs.test.ts
    │       │       ├── fetchers/
    │       │       │   ├── adzuna.ts
    │       │       │   ├── arbeitnow.ts
    │       │       │   ├── ashby.ts
    │       │       │   ├── config.ts
    │       │       │   ├── greenhouse.ts
    │       │       │   ├── http.ts
    │       │       │   ├── index.ts
    │       │       │   ├── jooble.ts
    │       │       │   ├── jsearch.ts
    │       │       │   ├── lever.ts
    │       │       │   ├── remotive.ts
    │       │       │   └── smartrecruiters.ts
    │       │       ├── html.ts
    │       │       ├── index.ts
    │       │       ├── ingest.ts
    │       │       ├── matcher.ts
    │       │       ├── providers.ts
    │       │       ├── recalculate.ts
    │       │       ├── relevance.ts
    │       │       └── types.ts
    │       └── routes/
    │           ├── applications.ts
    │           ├── jobs.ts
    │           └── profile.ts
    └── web/                          # @job-aggregator/web (React + Vite + Tailwind UI)
        ├── index.html
        ├── package.json
        ├── tsconfig.json
        ├── vite.config.ts
        └── src/
            ├── App.tsx
            ├── api.ts
            ├── index.css
            ├── main.tsx
            ├── types.ts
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
                ├── country.test.ts
                ├── country.ts
                ├── experience.test.ts
                ├── experience.ts
                └── referral.ts
```

---

## Prerequisites

- **Node.js** `>= 20.x` (tested on `v24.18.0`)
- **npm** `>= 10.x` (ships with Node.js)
- **PostgreSQL** — one of:
  - **Docker Desktop** (recommended locally via `docker-compose.yml`), **or**
  - Local PostgreSQL 16+ installation, **or**
  - Cloud PostgreSQL (e.g., **Neon**, Supabase, Render Postgres)

---

## Fresh Clone Setup & Running Locally

### 1. Clone the Repository & Install Dependencies

```bash
git clone <your-repository-url>
cd Job-Aggregator
npm install
```

### 2. Configure Environment Variables (`.env`)

Copy `.env.example` to `.env` at the repository root:

```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Generate a cryptographically random `CRON_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

Update `.env`:
- Keep `DATABASE_URL="postgresql://postgres:postgres@localhost:5432/jobtracker?schema=public"` if using Docker locally, or paste your cloud PostgreSQL connection string.
- Set `CRON_SECRET` to the generated hex string.
- Set `VITE_CRON_SECRET` to the same string for one-click **Sync New Jobs** in local dev *(omit `VITE_CRON_SECRET` in public deployments so the UI prompts for the secret instead)*.
- Optionally add `RAPIDAPI_KEY`, `ADZUNA_APP_ID` + `ADZUNA_APP_KEY`, and/or `JOOBLE_API_KEY`.

### 3. Start PostgreSQL

**Option A — Docker Compose (Recommended for Local Dev):**

Start Docker Desktop, then run:

```bash
docker compose up -d
```

**Option B — Local PostgreSQL / Cloud (Neon):**

Ensure your Postgres instance is running, the `jobtracker` database exists (for local), and `DATABASE_URL` in `.env` is reachable.

### 4. Generate Prisma Client, Apply Migrations, and Seed `UserProfile`

```bash
npm run db:generate
npx prisma migrate deploy
npm run db:seed
```

> **Note:** On a fresh clone, use `npx prisma migrate deploy` to apply the checked-in migrations (`prisma/migrations/`). If your cloud Postgres does not support migration history or shadow DBs during development, `npm run db:push` syncs the schema directly.

### 5. Build Shared Package & Start the Application

Build `@job-aggregator/shared` so both `apps/api` and `apps/web` resolve compiled shared types cleanly, then start both dev servers concurrently:

```bash
npm run build -w @job-aggregator/shared
npm run dev
```

- **Frontend (React + Vite)**: http://localhost:5173
- **Backend API (Express)**: http://localhost:4000 (health check: http://localhost:4000/api/health)

### 6. Run Your First Job Sync

- **Via UI**: Open http://localhost:5173 and click **Sync New Jobs** in the top filter bar.
- **Via CLI**:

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

See [`.env.example`](./.env.example) for the complete template:

| Variable | Required | Default / Example | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | **Yes** | `postgresql://postgres:postgres@localhost:5432/jobtracker?schema=public` | PostgreSQL connection string for Prisma |
| `PORT` | No | `4000` | Express API port |
| `CORS_ORIGIN` | No | `https://your-app.vercel.app` | Comma-separated allowed frontend origins in production (allows all if unset) |
| `CRON_SECRET` | **Yes** | `<48-char hex>` | Protects `POST /api/jobs/sync` via `x-cron-secret` or `Authorization: Bearer` |
| `VITE_CRON_SECRET` | No | `""` | Auto-populates sync header in local UI; omit in public deployments |
| `VITE_API_URL` | No | `http://localhost:4000` | Dev proxy target locally; deployed API base URL in production (`vite build`) |
| `RAPIDAPI_KEY` | No | `""` | RapidAPI key for JSearch (skipped cleanly if unset) |
| `RAPIDAPI_HOST` | No | `jsearch.p.rapidapi.com` | RapidAPI host header for JSearch |
| `RAPIDAPI_JSEARCH_PATH` | No | `/search-v2` | JSearch search endpoint path |
| `JSEARCH_COUNTRY` | No | `in` | Country parameter passed to JSearch |
| `JSEARCH_DATE_POSTED` | No | `month` | Recency window (`today`, `3days`, `week`, `month`) |
| `JSEARCH_NUM_PAGES` | No | `2` | Result pages requested per JSearch query |
| `ADZUNA_APP_ID` | No | `""` | Adzuna India Application ID |
| `ADZUNA_APP_KEY` | No | `""` | Adzuna India Application Key |
| `JOOBLE_API_KEY` | No | `""` | Jooble India API Key |
| `GREENHOUSE_BOARD_TOKENS` | No | `razorpay,groww,zepto,...` | Comma-separated Greenhouse board slugs |
| `LEVER_BOARD_TOKENS` | No | `cred,meesho,atlassian,...` | Comma-separated Lever board slugs |
| `ASHBY_BOARD_TOKENS` | No | `postman,linear,vercel,...` | Comma-separated Ashby board slugs |
| `SMARTRECRUITERS_BOARD_TOKENS` | No | `Freshworks,Sprinklr,...` | Comma-separated SmartRecruiters company IDs |

### Obtaining Optional Aggregator Keys

1. **RapidAPI JSearch (`RAPIDAPI_KEY`)**: Sign up at [rapidapi.com](https://rapidapi.com), open **JSearch** (`letscrape-6bRBa3QguO5/api/jsearch`), subscribe to the free **Basic** tier, and copy `X-RapidAPI-Key`.
2. **Adzuna (`ADZUNA_APP_ID`, `ADZUNA_APP_KEY`)**: Register at [developer.adzuna.com](https://developer.adzuna.com) for India (`in`) feeds *(new apps include 25 test calls in Pending Activation)*.
3. **Jooble (`JOOBLE_API_KEY`)**: Request a free key at [jooble.org/api/about](https://jooble.org/api/about).

---

## Available Scripts

### Root Commands (`package.json`)

| Command | Description |
| --- | --- |
| `npm run dev` | Starts `@job-aggregator/api` (`:4000`) and `@job-aggregator/web` (`:5173`) concurrently |
| `npm run build` | Builds `@job-aggregator/shared`, `@job-aggregator/api`, and `@job-aggregator/web` |
| `npm run build:api` | Generates Prisma Client and builds `@job-aggregator/shared` + `@job-aggregator/api` |
| `npm run build:web` | Builds `@job-aggregator/shared` + `@job-aggregator/web` |
| `npm run start:api` | Runs compiled Express server (`@job-aggregator/api`) |
| `npm run typecheck` | Runs `tsc --noEmit` across all three workspaces |
| `npm run db:generate` | Generates Prisma Client into `node_modules/@prisma/client` |
| `npm run db:migrate` | Runs `prisma migrate dev` to create/apply new migrations |
| `npm run db:migrate:deploy` | Applies checked-in migrations in production (`prisma migrate deploy`) |
| `npm run db:push` | Pushes `prisma/schema.prisma` directly without migration history |
| `npm run db:seed` | Seeds `UserProfile` via [`prisma/seed.ts`](./prisma/seed.ts) |
| `npm run db:studio` | Opens Prisma Studio to inspect PostgreSQL data |

### Workspace Commands

| Command | Description |
| --- | --- |
| `npm run test -w @job-aggregator/api` | Runs backend unit tests (`apps/api/src/lib/jobs/__tests__/jobs.test.ts`) |
| `npm run start -w @job-aggregator/api` | Runs compiled Express server (`node dist/index.js`) |
| `npm run preview -w @job-aggregator/web` | Previews the built Vite bundle locally |

---

## API Endpoints Reference

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check (`{ "status": "ok" }`) |
| `GET` | `/api/jobs` | Public | Lists ingested jobs ordered by `matchScore` desc, `postedAt` desc (supports `?source=`, `?workMode=`, `?limit=2000`) |
| `POST` | `/api/jobs/sync` | `x-cron-secret` or `Bearer` | Runs `ingestJobs()` with optional `{ includeJSearch, includeAdzuna, includeJooble, ... }` overrides |
| `GET` | `/api/jobs/providers` | Public | Returns quota usage, configured state, and toggle flags for `jsearch`, `adzuna`, `jooble` |
| `PATCH` | `/api/jobs/providers/:provider` | Public | Updates `{ enabled, requestLimit, resetUsage }` for a keyed provider |
| `GET` | `/api/applications` | Public | Lists all tracked applications with joined `job` |
| `POST` | `/api/applications` | Public | Upserts an application record (`jobId`, `status`, `appliedAt`, `jdSnapshot`, `notes`, `referralContact`) |
| `PATCH` | `/api/applications/:id` | Public | Updates `status`, `notes`, or `referralContact` |
| `GET` | `/api/profile` | Public | Returns the seeded `UserProfile` |
| `PUT` | `/api/profile` | Public | Updates `skills`, `targetRoles`, `preferredLocations`, and recalculates match scores across existing jobs |

---

## Build & Testing Instructions

```bash
# 1. Generate Prisma Client
npm run db:generate

# 2. Typecheck all packages
npm run typecheck

# 3. Full production build (shared + api + web)
npm run build

# 4. Run backend ingestion, matching, recalculation, and provider toggle tests
npm run test -w @job-aggregator/api

# 5. Run frontend country and experience filter tests
npx tsx --test apps/web/src/utils/country.test.ts apps/web/src/utils/experience.test.ts
```

---

## Deployment Guide (Free Tier)

This repository includes ready-to-use deployment configurations for a **$0/month** cloud stack:
- **Database**: **Neon** (`neon.tech` free serverless PostgreSQL)
- **Backend API**: **Render** (`render.com` free Web Service via [`render.yaml`](./render.yaml))
- **Frontend UI**: **Vercel** (`vercel.com` Hobby static hosting via [`vercel.json`](./vercel.json))
- **Automated Daily Sync**: **GitHub Actions** ([`.github/workflows/daily-job-sync.yml`](./.github/workflows/daily-job-sync.yml))

### Step 1: Provision Free PostgreSQL on Neon

1. Sign up at [neon.tech](https://neon.tech) and create a project (e.g., `job-aggregator`).
2. Copy the **Connection String** (make sure `?sslmode=require` is included).
   - *Tip:* If you copy Neon's pooled URL (`-pooler`) for runtime, use Neon's **Direct (non-pooled)** URL once from your local terminal to apply migrations and seed your profile cleanly:
   ```bash
   # Windows PowerShell
   $env:DATABASE_URL="postgresql://neondb_owner:...@ep-...aws.neon.tech/neondb?sslmode=require"
   npx prisma migrate deploy
   npm run db:seed
   ```

### Step 2: Deploy the Backend API on Render (Free Tier)

1. Push your latest commits to GitHub (make sure [`render.yaml`](./render.yaml), [`vercel.json`](./vercel.json), and [`.github/workflows/daily-job-sync.yml`](./.github/workflows/daily-job-sync.yml) are pushed).
2. Log in to [render.com](https://render.com) -> **New +** -> **Blueprint** (or **Web Service** connected to your GitHub repo).
   - If creating manually instead of Blueprint:
     - **Runtime**: `Node`
     - **Instance Type**: `Free`
     - **Build Command**: `npm ci --include=dev && npm run build:api`
     - **Start Command**: `npm run db:migrate:deploy && npm run start:api`
     - **Health Check Path**: `/api/health`
3. Set Environment Variables on Render:
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = your Neon connection string
   - `CRON_SECRET` = strong random secret (keep a copy for Step 5 & UI sync)
   - `CORS_ORIGIN` = *(leave blank for now; set to your Vercel URL in Step 4)*
   - Optional keys: `RAPIDAPI_KEY`, `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, `JOOBLE_API_KEY`
4. Deploy and verify `https://<your-render-service>.onrender.com/api/health` returns `{"status":"ok",...}`.

### Step 3: Deploy the React Frontend on Vercel (Free Hobby Tier)

1. Log in to [vercel.com](https://vercel.com) -> **Add New Project** -> import your GitHub repo.
2. Vercel reads [`vercel.json`](./vercel.json) automatically (`npm ci --include=dev`, `npm run build:web`, output `apps/web/dist`).
3. Add **Environment Variable** in Vercel:
   - `VITE_API_URL` = `https://<your-render-service>.onrender.com` *(no trailing slash)*
   - **Important:** Do **not** add `VITE_CRON_SECRET` on Vercel so your secret is never bundled into public client JavaScript. When you click **Sync New Jobs** in the deployed UI, enter `CRON_SECRET` once in the prompt (it is saved in your browser's `localStorage`).
4. Deploy and note your live Vercel URL (e.g., `https://job-aggregator-ui.vercel.app`).

### Step 4: Lock Down CORS on Render

1. Return to Render -> **Environment** -> set:
   - `CORS_ORIGIN` = `https://job-aggregator-ui.vercel.app`
2. Save & redeploy so only your Vercel frontend can make cross-origin browser calls to your API.

### Step 5: Enable Free Daily Sync via GitHub Actions

1. On GitHub, open your repository -> **Settings** -> **Secrets and variables** -> **Actions** -> **New repository secret**:
   - `API_URL` = `https://<your-render-service>.onrender.com` *(no trailing slash)*
   - `CRON_SECRET` = the exact `CRON_SECRET` set on Render
2. Open the **Actions** tab -> select **Daily Job Sync** -> click **Run workflow** to test immediately. It wakes the free Render instance via `/api/health` first and runs `POST /api/jobs/sync` daily at `03:00 UTC` (`08:30 AM IST`).

> **Free-Tier Cold Start Note:** Render's free Web Service spins down after 15 minutes of inactivity (~30–50s wake-up on the first request), and Neon auto-suspends after 5 minutes (~1–2s wake-up). The first load after idle time may take ~30 seconds, after which requests respond immediately.

---

## Troubleshooting

- **`Error: P1001: Can't reach database server at localhost:5432`**:
  Ensure Docker Desktop is running and run `docker compose up -d`, or verify `DATABASE_URL` in `.env` points to your active PostgreSQL instance.
- **`POST /api/jobs/sync` returns `401 Unauthorized`**:
  Ensure `CRON_SECRET` in `.env` matches the `x-cron-secret` header (and `VITE_CRON_SECRET` in local dev), then restart `npm run dev`.
- **RapidAPI JSearch returns `403` or `404`**:
  Confirm you subscribed to the **Basic (\$0/month)** plan on `rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch` for the same RapidAPI App whose key is in `.env`, and keep `RAPIDAPI_HOST="jsearch.p.rapidapi.com"` and `RAPIDAPI_JSEARCH_PATH="/search-v2"`.
- **No jobs appear under a Platform filter (e.g., LinkedIn / Naukri)**:
  Ensure **Direct Career Page Only** and **Posted Last 24h** are not enabled simultaneously (aggregator postings are not direct ATS career pages). Use the **Quick External Portals** bar for direct login-walled portal searches.
