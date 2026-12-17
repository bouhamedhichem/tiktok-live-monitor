# TIKSCOPE AI — Initial Threat Model

**Scope:** Existing monitor plus proposed multi-user web platform  
**Method:** Asset / trust-boundary / threat / mitigation review  
**Status:** Initial model; update as architecture and data flows are implemented

## 1. Assets to protect

- User identities, password verifiers and active sessions.
- Workspace membership, roles and tenant boundaries.
- TikTok integration configuration and any provider credentials.
- Public chat events, usernames and profile metadata.
- Optional contact data and consent records.
- Moderation decisions and audit history.
- Export files, backups, logs and analytics.
- AI prompts, model outputs and any connected tools.

## 2. Trust boundaries

1. Browser to API.
2. Browser to Socket.IO.
3. Application server to PostgreSQL.
4. Application server to TikTok provider adapter.
5. Application server to AI provider (future).
6. Application server to export/download storage.
7. CI/CD runner to repository and deployment environment.

All incoming content from users, TikTok events, external APIs, files and model outputs is untrusted.

## 3. Priority threats and required controls

| Threat | Impact | Required controls |
|---|---|---|
| Unauthenticated API or socket command | Data disclosure, destructive actions | Authentication middleware, authorization per route/event |
| Cross-tenant identifier manipulation | Workspace data leakage | Workspace-scoped queries, ownership constraints, negative isolation tests |
| Socket event broadcast to all clients | Cross-workspace live data leakage | Authenticated socket rooms scoped to workspace/session |
| Weak session lifecycle | Account takeover | Vetted identity/session design, secure cookies, rotation, expiry, revocation |
| CSRF / CORS misconfiguration | Unauthorized state changes | SameSite policy, CSRF token/origin checks, explicit origin allowlist |
| Injection / malformed payload | Data corruption or code execution | Server-side schema validation, parameterized queries, output encoding |
| Sensitive contact data over-collection | Privacy harm and regulatory exposure | Data minimization, opt-in purpose, masking, retention, deletion |
| Export endpoint abuse | Bulk data exfiltration | Role checks, tenant scoping, export limits, audit logs, expiring download access |
| Connector compromise or protocol change | Service compromise / outage | Isolated adapter, dependency pinning/scanning, payload validation, bounded retries |
| AI prompt injection via comments | Unsafe model/tool behavior | Treat chat as untrusted, no tool authority from content, structured outputs, human approval |
| Secret leakage in repository/logs | Account/service compromise | Secret scanning, runtime secret injection, redaction, rotation if verified exposed |
| Data loss on restart | Loss of session history | PostgreSQL, automated backups, restore drills |
| Dependency/supply-chain compromise | Application compromise | Lockfiles, provenance/license review, automated vulnerability scans, update policy |

## 4. Data handling rules

- Do not assume public visibility means unrestricted secondary use.
- Do not treat a phone-number-like string as consent to contact.
- Contact capture must be disabled by default or explicitly configured for a declared purpose with appropriate notice/consent.
- Mask contact values in broad dashboards and logs.
- Restrict raw contact access to authorized roles.
- Provide deletion, export, retention and consent-withdrawal workflows.
- Never log passwords, session tokens, provider secrets or full sensitive payloads.
- Define retention periods before production collection begins.

## 5. Authorization matrix (initial)

| Capability | Owner | Admin | Analyst | Moderator | Viewer |
|---|---:|---:|---:|---:|---:|
| Manage workspace and billing/settings | Yes | Limited | No | No | No |
| Invite/manage members | Yes | Yes | No | No | No |
| Manage provider connections | Yes | Yes | No | No | No |
| View live sessions and analytics | Yes | Yes | Yes | Yes | Yes |
| Configure keyword rules | Yes | Yes | Yes | Limited | No |
| Review moderation queue | Yes | Yes | View | Yes | No |
| Access raw contact data | Yes | Explicit grant | No by default | No by default | No |
| Export workspace data | Yes | Yes | Explicit grant | No | No |
| Delete workspace | Yes | No | No | No | No |

All permissions must be enforced server-side and may be further restricted by workspace policy.

## 6. Security verification gates

- Unauthenticated REST requests are rejected.
- Unauthenticated Socket.IO connections and commands are rejected.
- Every tenant-scoped route rejects foreign workspace IDs.
- Socket broadcasts reach only authorized workspace/session members.
- Role matrix is tested for allowed and denied operations.
- Invalid and oversized inputs are rejected safely.
- Exports are authorized, scoped and audited.
- Secrets are absent from tracked source and logs.
- Retention and deletion tests verify that personal data is removed from active stores and scheduled for backup expiry according to policy.
- Dependency and static security scans are reviewed before release.

## 7. Residual risks

- The current unofficial TikTok connector is outside the platform's control and may break or conflict with platform terms. Its use must remain explicitly authorized and subject to legal/platform review.
- Jurisdiction-specific privacy obligations require review before commercial deployment.
- AI analytics may misclassify language, sarcasm or dialect; output must be presented as assistive rather than authoritative.
