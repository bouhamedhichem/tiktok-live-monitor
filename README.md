# TIKSCOPE AI — TikTok LIVE Intelligence

TIKSCOPE AI is evolving from a real-time dashboard into a creator intelligence workspace. The current working slice connects to an authorized **TikTok LIVE** room, streams comments in real time, flags phone-like sequences, @mentions and custom keywords, and provides secure single-admin access, descriptive audience analytics, a lead CRM pipeline, searchable records and CSV/XLSX exports through a cinematic dark/light web dashboard.

![status](https://img.shields.io/badge/status-foundation--validated-2dd4bf)

---

## ⚠️ Legal & ethical use — read this first

This project reads TikTok's **public** LIVE chat using
[`tiktok-live-connector`](https://github.com/zerodytrash/TikTok-Live-Connector),
an unofficial, community-maintained library. There is no official TikTok API
for this. Before you use this tool:

- **Only monitor rooms you own, operate, or are explicitly authorized to
  monitor** (e.g. your own live-selling stream, or a client's stream with
  their permission). Watching someone else's LIVE without authorization to
  harvest their commenters' data is not what this tool is for.
- **This is a reverse-engineering integration, not an official API.** TikTok
  can change its protocol at any time, which may break the connection until
  the `tiktok-live-connector` dependency is updated. Treat it as a monitoring
  tool for demos, moderation, and your own streams — not as production
  infrastructure you'd bet a business on without your own risk assessment.
- **A phone number typed into a live chat is not consent to be contacted.**
  The "leads" table is meant for things like a live-selling stream where
  viewers voluntarily post their number because *you* asked them to (e.g.
  "drop your number for the discount code"). It is **not** a tool for
  scraping contact lists from other people's streams to cold-call or spam.
  Exporting is a manual, explicit action for exactly this reason — nothing
  in this app auto-contacts anyone.
- **Comply with the law where you operate.** Rules on unsolicited contact,
  telemarketing, and data protection (e.g. TCPA, GDPR, CCPA, or your local
  equivalent) apply to what you *do* with the numbers this tool surfaces,
  regardless of where they came from.
- **No spam, no abuse.** Don't use the keyword/lead features to identify
  people to harass, mass-message, or deceive.

If you're building this for a client, put a version of this section in front
of them too — it's part of using the tool responsibly, not boilerplate.

---

## Features

- 🔴 **Live connection** to a public TikTok LIVE room with automatic
  reconnect (bounded retries with backoff)
- 💬 **Real-time comment feed** over WebSocket (Socket.IO), newest-first
- 📞 **Phone number detection** — normalizes and validates digit sequences
  found in comments
- 🏷️ **Custom keyword flagging** — add/remove keywords live, no restart
  needed
- 🔎 **@mention extraction** from comment text
- 🧹 **Automatic de-duplication** — repeated webcast events are dropped;
  leads are keyed by normalized phone number so the same number never
  appears twice (it just bumps a "seen ×N" counter instead)
- 🕒 **Timestamps** on every comment and every lead (first seen / last seen)
- 💾 **One-click export** to CSV and Excel (`.xlsx`), for both the comment
  log and the leads table
- ⏸️ **Pause / Resume / Clear** controls — pausing keeps the connection
  alive but stops recording new comments, so you don't need to reconnect
  (and risk rate limits) just to take a break
- 🔍 **Search, filter, and sort** on both the live feed (by text/username,
  by tag, by time) and the leads table (by phone/username, by any column)
- 🟢 **Connection status indicator** — idle / connecting / listening /
  paused / disconnected / error, with a live "pulse" animation
- 📝 **Structured logging** (Winston) to console + rotating log files, plus
  a live event log panel in the dashboard
- 🌗 **Dark and light mode**, persisted across sessions
- ✨ **Optional AI intelligence** — evidence-based recommendations from aggregate metrics through the server-side OpenAI Responses API; no raw comments or contact details are sent
- 🎬 **Creator Studio** — original 9:16 video concepts, hooks, scripts, shot lists and saved brief history, restricted to original/licensed/public-domain footage
- 📊 **Descriptive LIVE analytics** — activity timeline, unique authors,
  top keywords and engagement volume (not AI-generated sentiment claims)
- 🔐 **Secure workspace** — signed expiring sessions, protected REST and
  Socket.IO access, login throttling and production consent acknowledgement
- 🗂️ **Lead CRM pipeline** — new/contacted/qualified/converted/archived
  stages, internal notes, tags and searchable lead records
- 📱 **Responsive layout** — sidebar collapses to a stacked layout on
  narrow screens

---

## Architecture

```
tiktok-live-monitor/
├── backend/                    Node.js 22 + Express + Socket.IO
│   ├── src/
│   │   ├── config/             Centralized env-based configuration
│   │   ├── services/
│   │   │   ├── tiktokService.js      Connects to TikTok LIVE, emits events
│   │   │   ├── extractionService.js  Phone/keyword/@mention detection
│   │   │   ├── storageService.js     PostgreSQL/local JSON adapter + dedupe
│   │   │   ├── databaseService.js    PostgreSQL migrations, pooled writes and imports
│   │   │   ├── exportService.js      CSV / XLSX generation without ExcelJS
│   │   │   ├── analyticsService.js   Descriptive LIVE analytics
│   │   │   ├── aiInsightsService.js  Privacy-minimized AI insights
│   │   │   └── creatorStudioService.js Rights-aware AI creator briefs
│   │   │   └── logger.js             Winston logger (console + files)
│   │   ├── websocket/           Socket.IO event wiring
│   │   ├── routes/              REST API (auth, data, CRM, analytics, AI, exports)
│   │   ├── data/                Runtime data: comments.json, leads.json,
│   │   │                        app.log, errors.log, exports/
│   │   └── server.js            App entry point
│   ├── package.json
│   └── .env.example
│
└── frontend/                   React 18 + Vite
    └── src/
        ├── components/         Header, ConnectionPanel, LiveFeed,
        │                       LeadsTable, LiveAnalyticsPanel,
        │                       AIInsightsPanel, CreatorStudioPanel
        ├── contexts/            ThemeContext (dark/light mode)
        ├── hooks/               useSocket — the single Socket.IO connection
        ├── services/            api.js — REST + export download helper
        ├── utils/               format.js, tiktok.js (link/username parsing)
        ├── index.css            Design tokens + all component styles
        ├── App.jsx
        └── main.jsx
```

**Data flow:** `tiktokService` opens a connection to the TikTok webcast feed
→ each `chat` event is analyzed by `extractionService` (phone numbers,
mentions, keyword matches) → the enriched comment is deduplicated and
persisted by `storageService` → `websocket/index.js` broadcasts it to every
connected dashboard over Socket.IO → the React `useSocket` hook updates
state → `LiveFeed` and `LeadsTable` re-render. Exports and history reads
also go through a plain REST API for anything that doesn't need to be
real-time (fetching the full backlog, downloading a file).

Production persistence uses managed PostgreSQL with versioned SQL migrations, parameterized writes, startup loading, a serialized write queue and graceful-shutdown flushing. Room authorization and privacy-notice acknowledgements are stored in an append-only audit table before a LIVE connection starts. Creator Studio briefs are saved per authenticated administrator and can be reopened or deleted. Local development can continue using debounced, atomic JSON files when `DATABASE_URL` is omitted.

---

## Prerequisites

- Node.js 22.12.0 or newer and npm
- A TikTok account that is currently LIVE (yours, or one you're authorized
  to monitor) to test against

---

## Setup

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
# edit .env if you want to change the port, default keywords, etc.
npm run dev        # starts on http://localhost:4000 with auto-reload
# or: npm start     # plain node, no auto-reload
```

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env   # only needed if the backend isn't on localhost:4000
npm run dev             # starts on http://localhost:5173
```

Open `http://localhost:5173`. Local development keeps authentication disabled by default. Enter a TikTok username that is currently live (without the `@`) and click **Connect**.

To exercise the sign-in flow locally, set `AUTH_ENABLED=true`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (at least 14 characters), and `AUTH_TOKEN_SECRET` (at least 32 random bytes) in `backend/.env`, then restart the backend. See [authentication deployment notes](docs/security/AUTHENTICATION_DEPLOYMENT.md).

### 3. Production build (frontend)

```bash
cd frontend
npm run build      # outputs static files to frontend/dist/
npm run preview    # serve the production build locally to sanity-check it
```

Serve `frontend/dist/` with any static host (Nginx, Vercel, Netlify, etc.),
and run the backend as a long-lived Node process (pm2, systemd, Docker —
whatever fits your deployment).

---

## Local Docker deployment

A full local stack is available through Docker Compose: PostgreSQL, the authenticated API and the production-built React frontend.

1. Copy `.env.docker.example` to `.env.docker` and replace all placeholder values with unique secrets.
2. Start Docker Desktop (or the Docker Engine).
3. Run:

```powershell
docker compose --env-file .env.docker up --build -d
docker compose --env-file .env.docker ps
```

4. Open `http://localhost:5173` and sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env.docker`.
5. Check API readiness at `http://localhost:4000/api/health`.

Stop the stack with `docker compose --env-file .env.docker down`. Keep the PostgreSQL volume by default; use `down -v` only when you intentionally want to erase local database data.

## Deploying on Render

The root `render.yaml` Blueprint defines both services:

- **`tikscope-api`** — Node.js + Express + Socket.IO backend.
- **`tikscope-web`** — React + Vite static frontend.

1. Push the modernization branch to GitHub.
2. In Render, choose **New + → Blueprint** and select this repository.
3. Provide the requested `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` (at least 14 characters). Render generates `AUTH_TOKEN_SECRET`.
4. Apply the Blueprint and wait for both services to deploy.
5. Verify the backend `/api/health` endpoint and open the frontend service URL.
6. Sign in with the configured administrator.

The Blueprint wires the frontend build to the backend hostname and configures the backend CORS allowlist from the frontend hostname. For a custom frontend domain, set the backend's `CORS_ORIGIN` to the exact HTTPS origin(s), comma-separated, then redeploy the backend.

**Important:** the Render Blueprint provisions managed PostgreSQL and injects its internal connection string into the API. The selected database plan is paid; verify the current Render price before applying the Blueprint. Production startup fails without `DATABASE_URL`. The database is persistent, but a verified backup/restore drill and multi-tenant data isolation are still outstanding.

For manual setup, environment variables, local commands and the full smoke-test checklist, follow [DEPLOYMENT.md](DEPLOYMENT.md).
## Example configuration (`backend/.env`)

```env
PORT=4000
CORS_ORIGIN=http://localhost:5173
DEFAULT_TIKTOK_USERNAME=
DEFAULT_KEYWORDS=giveaway,discount,order,interested,price
PHONE_MIN_DIGITS=8
PHONE_MAX_DIGITS=15
RECONNECT_MAX_ATTEMPTS=5
RECONNECT_DELAY_MS=4000
LOG_LEVEL=info
```

- `DEFAULT_KEYWORDS` seeds the keyword chips shown in the dashboard on
  first load; you can add/remove keywords live from the UI afterwards.
- `PHONE_MIN_DIGITS` / `PHONE_MAX_DIGITS` tune what counts as a plausible
  phone number, so short numeric strings (like "45" for a price) aren't
  misflagged.

---

## How it works, end to end

1. You type a TikTok username into the dashboard and hit **Connect**.
2. The frontend sends a `connect-room` event over Socket.IO to the backend.
3. The backend opens a `TikTokLiveConnection` to that room. If it's live,
   TikTok's webcast service starts pushing chat events.
4. Every `chat` event is run through `extractionService`, which pulls out
   phone-number-looking sequences, `@mentions`, and any of your configured
   keywords.
5. The enriched comment is checked against recent history to drop
   duplicates, then saved to `comments.json` and broadcast to the
   dashboard.
6. If a phone number was found, it's checked against the leads store by
   normalized number: new numbers become a new lead row; numbers seen
   before just bump a "seen ×N" counter and update "last seen" — so the
   same number is never listed twice.
7. You can pause (stop recording without disconncting), resume, clear the
   session, or export the comment log / leads table to CSV or Excel at any
   time via the sidebar.
8. If TikTok drops the connection (stream ends, network hiccup), the
   backend retries with a delay, up to a configurable number of attempts,
   and reflects `disconnected` / `error` in the status pill the whole time.

---

## Modernization status and next steps

The modernization branch adds a single-admin authentication foundation for REST and Socket.IO, a cinematic sign-in experience, signed expiring sessions, login throttling, server-side request limits, security headers, and regression/CI checks. This is not yet a complete multi-user SaaS implementation. See [the implementation plan](docs/modernization/IMPLEMENTATION_PLAN.md) and [authentication limitations](docs/security/AUTHENTICATION_DEPLOYMENT.md).

- **PostgreSQL persistence** is implemented for comments, leads, Creator Studio briefs and consent acknowledgements; multi-tenant/workspace scoping and a verified backup/restore drill remain future work
- **Multi-room monitoring** — watch several LIVE rooms at once, with a
  room switcher in the UI
- **Gift/like/follow tracking** — `tiktok-live-connector` also exposes
  gift, like, share, and follow events that aren't wired up yet
- **Multi-user identity and RBAC** with workspace membership, password hashing or an identity provider, session revocation and tenant isolation
- **Rate-limit / consent banner workflow** — an explicit "I confirm I have
  permission to monitor this room" checkbox before connecting, logged with
  a timestamp, for teams that need an audit trail
- **CRM webhook** for leads (opt-in, off by default) so a captured lead can
  be pushed to a system the *streamer themselves* already uses to follow up
  with customers who asked to be contacted — as opposed to any kind of
  automatic outreach
- **Expand automated tests** to cover database isolation, monitor lifecycle, Socket.IO authorization, export permissions, and frontend interactions
- **Dockerfile + docker-compose** for one-command local spin-up of both
  services

---

## Tech stack

**Backend:** Node.js, Express, Socket.IO, built-in HMAC session authentication, `tiktok-live-connector`, PostgreSQL (`postgres`), Winston, csv-stringify, dotenv

**Frontend:** React 18, Vite, Socket.IO client, lucide-react icons, plain
CSS with custom properties (no framework lock-in)


---

## Academic & Portfolio Projects

In addition to the TikTok LIVE monitoring application, this repository includes three software engineering portfolio projects. Their source code and setup instructions are maintained on the `feat/three-portfolio-websites` branch.

### 1. NexusERP — Business Management Dashboard
A React-based ERP/CRM interface for customer management, sales orders, inventory visibility and business analytics.

- **Technologies:** React, Vite, Recharts, JavaScript.
- **Highlights:** Customer search and creation, analytics dashboard, orders, inventory views and CSV export.
- **Project source:** [Open NexusERP](https://github.com/bouhamedhichem/tiktok-live-monitor/tree/feat/three-portfolio-websites/apps/nexus-erp)

### 2. QuantVision AI — Commodity Research Dashboard
An educational financial research interface for gold, silver and petroleum, with interactive charts, watchlists and simulated paper orders.

- **Technologies:** React, Vite, Recharts, JavaScript.
- **Highlights:** Commodity selection, chart periods, technical snapshots, persistent watchlists and simulated orders.
- **Project source:** [Open QuantVision AI](https://github.com/bouhamedhichem/tiktok-live-monitor/tree/feat/three-portfolio-websites/apps/quantvision-ai)
- **Note:** Market values are illustrative; this project does not provide live prices or execute real trades.

### 3. SentinelAI — Industrial Monitoring & Predictive Maintenance
An industrial monitoring prototype with organization accounts, machine telemetry, incident management and a separate anomaly-scoring service.

- **Technologies:** Python, FastAPI, PostgreSQL, SQLAlchemy, React, TypeScript, Docker.
- **Highlights:** JWT authentication, tenant-scoped machine and incident APIs, telemetry dashboard, simulator and baseline anomaly scoring.
- **Project source:** [Open SentinelAI](https://github.com/bouhamedhichem/tiktok-live-monitor/tree/feat/three-portfolio-websites/sentinel-ai)
- **Note:** Included ML/demo data is synthetic and has not been validated for safety-critical use.

### Portfolio overview
See [apps/PORTFOLIO_OVERVIEW.md](https://github.com/bouhamedhichem/tiktok-live-monitor/blob/feat/three-portfolio-websites/apps/PORTFOLIO_OVERVIEW.md) for setup instructions, architecture and current limitations.

