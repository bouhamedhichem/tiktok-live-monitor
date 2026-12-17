# TIKSCOPE AI — Deployment Guide

## Runtime requirement

Use Node.js **22.12.0 or newer** for both backend and frontend. The frontend uses Vite 8, which requires this supported Node.js baseline.

## $0 deployment (free-tier configuration)

The Blueprint uses only free Render service plans:

- `tikscope-api`: Render Free Node.js web service (512 MB RAM; may sleep after 15 minutes of inactivity and take about a minute to wake).
- `tikscope-web`: Render free static site.
- PostgreSQL: create a **Neon Free** project separately and paste its pooled connection string into the Render API service as the secret `DATABASE_URL`. The Blueprint deliberately does not provision a paid database.

Neon Free currently includes 1 GB storage per project, 100 compute-hours per month and 5 GB monthly public network transfer. Neon compute scales to zero after inactivity. Stay within the provider's free quotas and do not enable paid autoscaling or paid add-ons.

### Deploy

1. Create a free account at [Neon](https://neon.tech/) and create a PostgreSQL project.
2. Copy the pooled connection string (use SSL) from Neon. Keep it private.
3. Push the `feat/tikscope-ai-modernization` branch to GitHub and open the repository in Render.
4. Choose **New + → Blueprint** and select this repository. Confirm both Render services use the **Free** plan.
5. In the `tikscope-api` service environment, set `DATABASE_URL` to the Neon connection string. This is a secret and is intentionally not committed to Git.
6. Supply `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` of at least 14 characters. Keep the generated `AUTH_TOKEN_SECRET`.
7. Apply the Blueprint and wait for both services to finish.
8. Open the backend service and verify `/api/health` returns JSON with `ok: true` and `persistence: "postgres"`.
9. Open the static site URL and sign in.

**Free-tier limitations:** Render's free API service sleeps after 15 minutes without inbound traffic, and a wake-up can take about a minute. Local filesystem data is ephemeral, which is why PostgreSQL must be configured before production startup. Neon has storage, compute and transfer quotas. This is a $0 hobby/development deployment, not a high-availability production SLA. Monitor quotas and never upgrade a plan unless you explicitly choose to spend money.

## Custom domain

Add your domain in the Render static-site settings. If the frontend uses a custom domain, update the backend `CORS_ORIGIN` environment variable to the exact HTTPS origin(s), comma-separated, for example:

```env
CORS_ORIGIN=https://app.example.com,https://www.example.com
```

Do not include paths or trailing slashes. Trigger a backend redeploy after changing the value.

## Local Docker deployment

The repository includes a complete Compose stack. Copy `.env.docker.example` to `.env.docker`, replace the example credentials and secret with strong unique values, then run from the repository root:

```powershell
docker compose --env-file .env.docker up --build -d
docker compose --env-file .env.docker ps
```

Open `http://localhost:5173`; the API health endpoint is `http://localhost:4000/api/health`. Stop the stack with `docker compose --env-file .env.docker down`. The named PostgreSQL volume persists between restarts. Do not use `down -v` unless you intend to delete local database data.

## Local development

Backend:

```powershell
cd backend
Copy-Item .env.example .env
npm ci
npm test
npm start
```

Frontend, in a second terminal:

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run build
npm run dev
```

For local development, set a local administrator password and a random token secret in `backend/.env`. Keep both `.env` files out of Git. Without `DATABASE_URL`, the backend uses local JSON files; to exercise PostgreSQL locally, set `DATABASE_URL` to a development database and restart the API.

## Required production configuration

- `NODE_ENV=production`
- `AUTH_ENABLED=true`
- `CONSENT_REQUIRED=true`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD` (minimum 14 characters)
- `AUTH_TOKEN_SECRET` (at least 32 bytes)
- `CORS_ORIGIN` (exact HTTPS origin list)
- `DATABASE_URL` (managed PostgreSQL connection string; required in production)

Never commit credentials or paste them into issue comments.

## Optional AI insights

To enable the AI insights panel, add `OPENAI_API_KEY` manually in the backend service's Render Dashboard → Environment. It is intentionally not a required Blueprint input. The default model is `gpt-6.3-astra`; override it with `OPENAI_MODEL` if needed. The API key remains server-side. The insights endpoint sends aggregate counts, categorized keyword totals and minute-level activity only; it does not send usernames, comment text, phone numbers or lead notes. Creator Studio accepts a short topic brief and requires an explicit rights confirmation for original, licensed or public-domain footage. Generated briefs are persisted per authenticated administrator and can be reopened or deleted from the dashboard. Responses are requested with provider storage disabled. AI requests are rate-limited to one per minute per administrator. OpenAI API usage is billed separately from ChatGPT plans; review current API pricing before enabling it.

## Persistence, migration and recovery

Production requires PostgreSQL; use the Neon Free connection string in the Render `DATABASE_URL` secret as described above. The API applies versioned SQL migrations before opening its HTTP listener, loads comments, leads and saved Creator Studio briefs into the in-process cache, serializes database writes, and flushes pending writes during graceful shutdown. On first initialization, existing local JSON comments and leads are imported into an empty database without overwriting existing rows. The legacy JSON files are retained for local development only. Monitoring authorization and privacy-notice acknowledgements are recorded in an append-only audit table before a LIVE connection is started.

Use the provider's automated backup and point-in-time recovery features where available. Before a release, verify a logical backup and restore into a separate database. Example manual backup/restore commands (run from a trusted machine with PostgreSQL client tools installed):

```powershell
pg_dump --format=custom --no-owner --file=tikscope-backup.dump $env:DATABASE_URL
$env:RESTORE_DATABASE_URL = "postgresql://..."
pg_restore --clean --if-exists --no-owner --dbname=$env:RESTORE_DATABASE_URL tikscope-backup.dump
```

The current release is still a single-admin, single-monitor deployment. Workspace/tenant isolation, multi-user RBAC, a full video rendering/editing/export pipeline, and a verified operational backup/restore drill remain outstanding.

The TikTok LIVE connector is unofficial and may break when TikTok changes its services. Only monitor accounts/rooms you own or are explicitly authorized to monitor. A public comment is not consent to store a phone number for marketing or contact the commenter.

## Automated post-deployment smoke test

After both services are deployed, run this from the repository root with Node.js installed. Use the exact backend and frontend HTTPS origins; do not put secrets in shell history if your terminal records commands.

PowerShell:

```powershell
$env:BASE_URL = "https://YOUR-BACKEND.onrender.com"
$env:FRONTEND_ORIGIN = "https://YOUR-FRONTEND.onrender.com"
$env:ADMIN_EMAIL = "your-admin-email"
$env:ADMIN_PASSWORD = Read-Host "Admin password"
```

For the password, the smoke script expects the plain value in `ADMIN_PASSWORD`; set it in a secure terminal session using your preferred secret manager, then run:

```powershell
cd backend
npm ci
npm run smoke:deployment
```

The script checks the health endpoint, production authentication flag, unauthenticated API rejection, CORS preflight, administrator login, REST session, and authenticated Socket.IO handshake. It does not connect to a TikTok room or validate live connector behavior.

## Release verification checklist

- [ ] Both Render services exist and report a successful deploy.
- [ ] Backend `/api/health` returns HTTP 200.
- [ ] Frontend loads over HTTPS.
- [ ] Login works with the configured administrator.
- [ ] Invalid credentials are rejected and rate-limited.
- [ ] REST requests without a valid token are rejected.
- [ ] Socket.IO handshake without a valid token is rejected.
- [ ] Socket.IO events are tested only against an authorized test room.
- [ ] CORS allows the deployed frontend origin and rejects unrelated origins.
- [ ] Export endpoints work and downloaded files open correctly.
- [ ] PostgreSQL migrations complete and production health reports `persistence: postgres`.
- [ ] A backup is created and a restore is verified in a separate database before storing real customer records.
- [ ] Dependency audit has no unresolved high/critical findings before public production use.
