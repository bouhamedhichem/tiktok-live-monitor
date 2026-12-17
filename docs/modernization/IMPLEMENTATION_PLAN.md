# TIKSCOPE AI — Implementation and Modernization Plan

**Status:** Foundation implementation in progress; baseline CI passed; secure single-admin authentication slice added; multi-user and data platform remain pending  
**Target:** Responsive web application  
**Design direction:** Cinematic dark, premium SaaS  
**Repository:** `bouhamedhichem/tiktok-live-monitor`  
**Working branch:** `feat/tikscope-ai-modernization`

## 0. Current execution status

| Work item | Status | Evidence |
|---|---|---|
| Isolated modernization branch | Complete | `feat/tikscope-ai-modernization` |
| Initial architecture, threat and design documents | Complete | `docs/architecture`, `docs/security`, `docs/design` |
| Characterization and authentication API tests | Passed in GitHub Actions | `backend/test/extraction-and-input.test.js`, `backend/test/authService.test.js`, `backend/test/authApi.test.js` |
| Backend test command | Added | `backend/package.json` |
| Backend tests and frontend production build | Passed, including analytics tests | [GitHub Actions run](https://github.com/bouhamedhichem/tiktok-live-monitor/actions/runs/50142670536) |
| Single-admin REST and Socket.IO authentication | Implemented; backend tests passed | `backend/src/services/authService.js`, `backend/src/middleware/authenticate.js`, `backend/src/routes/api.js`, `backend/src/websocket/index.js` |
| Cinematic sign-in screen and authenticated frontend bootstrap | Implemented; frontend production build passed | `frontend/src/components/AuthScreen.jsx`, `frontend/src/App.jsx` |
| Production consent acknowledgement gate | Implemented for room connection; acknowledgement is logged, not yet stored as a durable consent record | `backend/src/websocket/index.js`, `frontend/src/components/ConnectionPanel.jsx` |
| Deterministic LIVE analytics API and dashboard panel | Implemented against existing stored comments; descriptive analytics only, not AI classification | `backend/src/services/analyticsService.js`, `backend/src/routes/api.js`, `frontend/src/components/LiveAnalyticsPanel.jsx` |
| Render production auth secrets and tracked frontend env cleanup | Implemented on branch; env file contained only the public API URL | `render.yaml`; `frontend/.env` removed |
| Dependency vulnerability remediation | Blocking: npm audit reported 21 backend advisories (10 moderate, 10 high, 1 critical) and 7 frontend advisories (2 moderate, 4 high, 1 critical) | Workflow audit output; details summarized in PR #3 |
| PostgreSQL comments/leads persistence, schema migrations and legacy JSON import | Implemented on modernization branch; CI integration validation pending | `backend/src/services/databaseService.js`, `backend/migrations/001_initial_schema.sql`, `render.yaml` |
| Append-only monitoring consent ledger | Implemented on modernization branch; CI validation pending | `backend/migrations/002_monitoring_consents.sql`, `backend/src/websocket/index.js` |
| Creator Studio saved brief history | Implemented on modernization branch; CI validation pending | `backend/migrations/003_creator_briefs.sql`, `backend/src/routes/api.js`, `frontend/src/components/CreatorStudioPanel.jsx` |
| Multi-user workspaces, granular RBAC and product modules | Not started | Planned below |

Do not treat added tests or a configured workflow as passing validation. Record actual workflow results after GitHub Actions executes them.

## 1. Product objective

Evolve the existing TikTok LIVE comment monitor into TIKSCOPE AI: a modular creator-operations and audience-intelligence web platform. Preserve the current working LIVE connection, comment feed, keyword detection, deduplication, pause/resume, connection state, and CSV/XLSX export while introducing production-grade identity, persistence, privacy, analytics, and creator workflows.

The platform is intended for creators, live-commerce operators, and teams who own a LIVE room or have explicit authorization to monitor it.

## 2. Existing baseline (verified from main)

- Frontend: React 18, Vite 5, JavaScript modules, Socket.IO client, Lucide React.
- Backend: Node.js CommonJS, Express 4, Socket.IO 4, Winston, ExcelJS, csv-stringify.
- TikTok connection: `tiktok-live-connector` 2.4.x, an unofficial community-maintained integration.
- Current model: one shared in-process monitor / one room at a time.
- Persistence: local JSON in development; PostgreSQL in production with migrations and a legacy JSON import path.
- Current features: LIVE room connection, real-time comments, phone-like sequence extraction, @mentions, custom keyword matches, deduplication, pause/resume, search/filter/sort, event logs, CSV/XLSX exports, dark/light theme.
- Current frontend has no router or dedicated automated test scripts in its package manifest.
- The inspected API exposes comments, leads, keyword configuration, exports, clear-data and defaults endpoints. The inspected Socket.IO server accepts state-changing commands without application authentication or per-user authorization.
- The repository tracks `frontend/.env`. The inspected file contains a `VITE_API_URL` setting; no credential value was surfaced in this audit. Review whether the deployment URL should be committed, then remove tracked environment files from version control if appropriate.
- Root ignore rules cover environment filenames, but a file already tracked remains tracked until explicitly removed from the index.

## 3. Product modules

### Release 1 — Secure foundation and existing monitor
- Authentication, session lifecycle, password hashing or a vetted identity provider.
- Workspace membership and server-enforced roles.
- Authenticated REST and Socket.IO access.
- Tenant-scoped data access and audit events.
- PostgreSQL persistence and reversible migrations.
- Preserve the current monitor as the first vertical slice.
- Consent-aware contact capture; phone-like text is not automatically treated as permission to contact someone.
- Safe exports with authorization and audit events.

### Release 2 — Operations and intelligence
- Multi-session domain model, subject to connector and platform constraints.
- Session analytics: comment volume, active periods, keyword trends and connection reliability.
- Moderation queue, rule configuration and review history.
- Audience segmentation based on permitted, minimized data.
- AI summaries, topic clustering and sentiment signals with confidence/limitations shown.
- Human approval for consequential actions; no autonomous outreach or punitive moderation.

### Release 3 — CRM and Creator Studio
- Opt-in contact records, consent provenance, purpose, retention and deletion workflows.
- Creator content calendar and production briefs.
- Rights/asset metadata, license/source fields and publishing checklist.
- Hook, caption and subtitle planning; do not assume ownership of uploaded or referenced footage.
- Analytics exports and shareable reports with access controls.

### Release 4 — Production readiness
- Operational dashboards, structured telemetry and alerting.
- Backup and restore drills.
- Dependency, secret, container and static-analysis scanning.
- Load, failure-mode and WebSocket reconnect tests.
- Deployment runbook, rollback process and privacy documentation.

## 4. Target architecture

Use a **modular monolith** first. Do not introduce microservices or Redis until measured concurrency, queueing, or deployment requirements justify them.

### Web client
- React + TypeScript migration in small slices, retaining Vite.
- Feature-oriented modules and a shared design system.
- React Router (or equivalent) for authenticated application routes.
- Typed API client and typed Socket.IO event contracts.
- Reusable charts, tables, forms, command palette, empty/error/loading states.
- Responsive layouts, keyboard navigation, visible focus and reduced-motion support.

### Application server
- Node.js + TypeScript migration in small slices, retaining Express and Socket.IO initially.
- Transport / application-service / persistence boundaries.
- Server-side schema validation and authorization on every protected operation.
- Explicit API versioning and stable event contracts.
- Provider adapter boundary for TikTok LIVE integration.
- Structured logging with redaction; never log raw credentials or unnecessary personal data.

### Data layer
- PostgreSQL as the durable system of record.
- Prisma or another migration-capable ORM after a schema spike and dependency review.
- Tenant ownership on every tenant-scoped row, enforced in service queries and preferably database constraints/policies where appropriate.
- JSON files retained only as a temporary compatibility/import path, not as production multi-user persistence.
- Redis/queue infrastructure deferred until a measured need exists.

### TikTok integration boundary
- Define a provider interface for connect, disconnect, health and normalized events.
- Keep the current unofficial connector behind an explicitly labelled experimental adapter.
- Prefer official, authorized TikTok APIs/products where they provide the required approved capability.
- Treat connector breakage, rate limits, platform policy changes and unavailable events as expected failure modes.
- Do not bypass access controls, scrape private data, or claim official support for an unofficial connector.

## 5. Core domain model (initial proposal)

- User
- Workspace
- WorkspaceMembership (role)
- AuthSession
- IntegrationConnection (provider, status, encrypted/managed credential reference if applicable)
- LiveSession
- LiveEvent / ChatMessage
- KeywordRule
- ModerationCase and ModerationDecision
- Contact (optional, purpose-limited)
- ConsentRecord (purpose, source, timestamp, policy version, withdrawal)
- ExportJob
- AuditEvent

Every tenant-owned entity must have an explicit workspace relationship. Cross-workspace access must be denied by default. Personal contact data must be optional, minimized, masked in general views, access-controlled and subject to retention/deletion rules.

## 6. Cinematic design system

- Base surfaces: near-black graphite with layered charcoal panels.
- Accent system: restrained electric violet/indigo for primary actions; teal for positive/healthy states; amber for attention; red only for live/error/destructive states.
- Typography: contemporary sans-serif for interface hierarchy, tabular numerals/monospace for telemetry.
- Layout: compact left navigation, clear top command/status bar, generous analytical canvas, contextual right-side details where useful.
- Motion: purposeful 140–240 ms transitions, restrained live pulse, no continuous decorative movement, and reduced-motion alternatives.
- Charts: legible axes, units, empty states, time ranges and accessible summaries.
- Responsive: desktop-first analytical workspace, fully usable tablet and mobile navigation.
- Accessibility: WCAG 2.2 AA target, contrast, semantic landmarks, keyboard support, focus visibility, labels and non-color status cues.

## 7. Security baseline

- Authentication and server-side authorization before enabling multi-user deployment.
- RBAC with least privilege; roles initially Owner, Admin, Analyst, Moderator, Viewer.
- Tenant isolation tests for every data-access path.
- Secure, HttpOnly, SameSite cookies for browser sessions when cookie auth is selected; CSRF protection for state-changing cookie-authenticated requests.
- Password hashing with a current, vetted algorithm or delegated identity provider; no custom cryptography.
- Origin allowlist, secure headers, strict request size limits, rate limits and schema validation.
- Socket.IO authentication middleware, room scoping and per-event authorization.
- Secrets injected at runtime from the deployment secret manager; no secrets committed.
- TLS in deployment; encryption at rest for sensitive stores where supported.
- PII minimization, masking, retention, export and deletion workflows.
- Audit events for login, role changes, exports, integration changes and destructive operations.
- Dependency provenance, license review, vulnerability scanning and lockfile maintenance.
- Backups with restore tests; incident response and rollback runbooks.
- Treat all comments, profile fields, external connector payloads and AI input as untrusted data.

## 8. Quality gates

### Before each feature
- Acceptance criteria and data ownership documented.
- Threat/privacy impact considered.
- API and event contracts updated.
- Migration and rollback strategy defined where schema changes are involved.

### During implementation
- Small, reviewable commits on the modernization branch.
- Unit tests for domain logic and validation.
- Integration tests for API, database and Socket.IO authorization.
- Regression tests for existing monitor behavior.
- No fake production data or silent fallback on errors.
- Accessibility and responsive checks for UI changes.

### Before merge
- Install from lockfiles.
- Frontend production build.
- Backend tests and frontend tests.
- Lint/type checks.
- Dependency and secret scans.
- Tenant-isolation and authorization tests.
- Manual smoke test of connect, receive comment, pause, resume, disconnect, clear and exports using an authorized test room or deterministic fixture.
- Document exact commands and outcomes; skipped checks are not passes.

## 9. Incremental execution order

1. Establish baseline and branch protection / PR workflow.
2. Add characterization tests for extraction, normalization, deduplication, monitor lifecycle and export routes.
3. Address tracked environment-file hygiene and verify there are no exposed secrets before any rotation decision.
4. Add security middleware and authenticated REST/Socket.IO access in a compatibility-preserving slice.
5. Introduce PostgreSQL schema and migration path; import existing JSON data safely.
6. Add workspace and role isolation.
7. Migrate shared frontend/backend contracts to TypeScript.
8. Introduce route shell and cinematic design system.
9. Rebuild the command center around real API data.
10. Add analytics, moderation, CRM and Creator Studio one module at a time.
11. Add AI features only after data governance, evaluation and human review are in place.
12. Harden deployment, monitoring, backup and recovery.

## 10. Explicit non-goals and safeguards

- No scraping or harvesting of unauthorized rooms.
- No assumption that public comments imply consent to marketing contact.
- No automatic cold messaging or unsolicited outreach.
- No evasion of TikTok controls or platform restrictions.
- No claim that an unofficial connector is an official TikTok integration.
- No production AI decision that bans, contacts or otherwise materially affects a person without an authorized human review.
- No destructive rewrite of the existing application before regression coverage and a rollback path exist.

## 11. Definition of done

A module is done only when its behavior is implemented against real contracts, tenant access is enforced, tests pass, failure states are visible, privacy controls exist where needed, UI is responsive and accessible, documentation is current, and the exact validation evidence is recorded.


## 12. Implemented foundation slice — 2026-12-17

- Added signed HMAC-SHA-256 bearer sessions with eight-hour expiry, production configuration validation, constant-time credential comparison and per-IP login throttling.
- Protected REST routes after public health/auth bootstrap routes; added authenticated identity endpoint.
- Required authentication during Socket.IO handshake in production before sending bootstrap data or accepting monitor commands.
- Added a cinematic sign-in screen, sign-out, session-scoped browser token handling and authenticated CSV/XLSX download requests.
- Added a production-only room authorization/privacy acknowledgement gate and visible confirmation in the connection panel.
- Added a protected analytics overview endpoint and a live dashboard panel with real comment volume, recent activity, unique authors, detected contacts, keyword frequency and top authors. The panel is explicitly descriptive and does not claim AI sentiment or intent inference.
- Added npm audit reporting to CI. Current lockfiles contain 28 reported advisories across the two packages, including two critical findings; the audit step is informational and remediation is a merge/deploy blocker.
- Removed the tracked frontend/.env file after verifying it contained only the public backend URL, not an API credential. Production secrets are documented as unsynced Render environment variables.
- Added API-level authentication tests, token-service tests and Socket.IO handshake authorization tests. Backend tests and frontend production build passed in [GitHub Actions run](https://github.com/bouhamedhichem/tiktok-live-monitor/actions/runs/50142125908).
- This is a single configured administrator, not multi-user identity, tenant isolation or granular RBAC. The token storage and password configuration are transitional and documented in `docs/security/AUTHENTICATION_DEPLOYMENT.md`.
- The existing JSON persistence, shared monitor instance and global Socket.IO event broadcast are still not suitable for multi-tenant production use. PostgreSQL and workspace-scoped events are blocking requirements for the full product.
