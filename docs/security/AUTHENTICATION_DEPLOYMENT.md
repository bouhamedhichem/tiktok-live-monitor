# TIKSCOPE AI — Authentication deployment notes

## Current implementation boundary

The modernization branch adds a single-administrator authentication bootstrap. It is a security foundation for the existing single-workspace monitor, not the completed multi-user identity system.

Implemented:
- HMAC-SHA-256 signed bearer sessions with an eight-hour expiry.
- Constant-time comparison for configured email/password values.
- Production startup validation for administrator credentials and a 32-byte signing secret.
- Login attempt throttling per observed client IP.
- Authentication middleware for protected REST routes.
- Socket.IO handshake authentication before a client can receive the event backlog or send monitor commands.
- Production room-connection gate requiring explicit acknowledgement of room authorization and the privacy notice; acknowledgement is timestamped in application logs.
- Basic security response headers, bounded JSON request bodies and reduced public health output.
- Browser session token held in sessionStorage, cleared on sign-out.

Not yet implemented:
- Password hashing / account lifecycle and recovery.
- Multi-user accounts, workspace memberships, tenant isolation or granular RBAC.
- Server-side revocation, refresh-token rotation or device/session management.
- HttpOnly cookie session + CSRF strategy.
- Persistent audit trail for sign-in, export and destructive actions.
- PostgreSQL persistence.

## Required production environment

Set these values in the hosting provider's secret manager. Never commit real values.

```env
NODE_ENV=production
AUTH_ENABLED=true
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=<unique-long-random-password-at-least-14-characters>
AUTH_TOKEN_SECRET=<at-least-32-random-bytes>
CONSENT_REQUIRED=true
CORS_ORIGIN=https://your-frontend.example
```

Generate a signing secret with Node.js:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Do not reuse the example credentials. Do not commit real values. The frontend VITE_API_URL is public configuration, not a secret.

## Local development

Authentication is disabled by default when NODE_ENV is not production, preserving the current local developer workflow. To test the login flow locally, explicitly set AUTH_ENABLED=true and configure all three administrator values above.

## Important deployment caveats

- The current bearer token is held in browser sessionStorage. This is transitional; an XSS flaw could expose it. Keep dependencies current, avoid unsafe HTML rendering, and do not treat this as a final enterprise identity design.
- The configured administrator password is supplied as a deployment secret. Use a unique, long random value and restrict access to deployment settings. A future account system must store a vetted password hash, not plaintext passwords.
- The in-memory login limiter is per process and is not a distributed rate limiter. Multi-instance deployment requires a shared rate-limit store.
- This bootstrap supports one configured administrator, not multiple users or tenants. Do not market or deploy it as multi-tenant RBAC.
- HTTPS is mandatory in production. Set CORS to the exact frontend origin; do not use wildcard origins.
- The consent acknowledgement is currently an operational log event, not a durable consent ledger. A production CRM must add versioned consent records, purpose, withdrawal and retention workflows before collecting or acting on contact data.
- Authentication does not grant permission to monitor arbitrary TikTok rooms. Only connect to rooms you own or are explicitly authorized to monitor.
