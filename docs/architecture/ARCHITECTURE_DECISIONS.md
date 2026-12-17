# TIKSCOPE AI — Architecture Decision Records

## ADR-001: Modernize the existing repository incrementally

**Status:** Accepted  
**Decision:** Preserve the existing React/Vite frontend, Express/Socket.IO backend and TikTok monitor behavior as the first vertical slice. Introduce tests and typed contracts before broad refactoring.

**Rationale:** The current repository contains useful working functionality. A rewrite would increase regression risk and discard existing behavior without evidence.

**Consequences:** Temporary JavaScript and TypeScript coexistence is acceptable during migration. New modules should use TypeScript after the toolchain and test baseline are established.

## ADR-002: Start with a modular monolith

**Status:** Accepted  
**Decision:** Keep one deployable application boundary with explicit modules: identity/access, workspaces, monitoring, provider integration, analytics, moderation, CRM, creator studio, exports and audit.

**Rationale:** Current scale and team size do not justify microservices. Clear module contracts preserve the option to split workloads later.

**Consequences:** Domain services must not import transport-layer code. Cross-module calls should use explicit interfaces or application services.

## ADR-003: PostgreSQL as durable persistence

**Status:** Accepted in principle; implementation requires schema review  
**Decision:** Use PostgreSQL as the system of record and a migration-managed ORM (Prisma is the initial candidate).

**Rationale:** JSON files are not safe or sufficient for concurrent multi-user, tenant-scoped production data.

**Consequences:** Define migrations, backup/restore, tenant ownership and import compatibility before switching production reads/writes. Do not delete the JSON compatibility path until verified migration and rollback.

## ADR-004: Tenant isolation and RBAC are foundational

**Status:** Accepted  
**Decision:** All user-owned operational data belongs to a workspace. Every protected REST route and Socket.IO event performs server-side authentication, workspace scoping and role authorization.

**Rationale:** Client-side hiding is not authorization. Shared monitor state and broadcast-to-all sockets are incompatible with a multi-user product.

**Consequences:** Tests must prove that one workspace cannot read, mutate, export or receive another workspace's events.

## ADR-005: TikTok integration is provider-adapted and explicitly qualified

**Status:** Accepted  
**Decision:** Define a provider interface. The existing `tiktok-live-connector` remains an experimental, unofficial adapter until an approved official integration meets the product requirements.

**Rationale:** Unofficial protocol dependencies can break without notice and must not be represented as official API access.

**Consequences:** Normalize events at the provider boundary, record provider/version diagnostics, handle disconnects and missing event types, and never bypass platform access controls.

## ADR-006: Human review for consequential AI and moderation actions

**Status:** Accepted  
**Decision:** AI may summarize, classify, prioritize and recommend. Any consequential moderation or contact action requires an authorized human decision and an audit record.

**Rationale:** Model output is probabilistic and comments/profile data are untrusted input.

**Consequences:** Show evidence, confidence/uncertainty, action scope and reviewer identity. Do not equate a confidence score with authorization.

## ADR-007: Cinematic design must remain accessible and performant

**Status:** Accepted  
**Decision:** Use a restrained cinematic dark visual language with purposeful motion, WCAG 2.2 AA as a target, responsive behavior and reduced-motion support.

**Rationale:** Visual quality must not compromise task completion, legibility or accessibility.

**Consequences:** Motion tokens, contrast checks, keyboard tests and small-screen behavior are part of acceptance criteria.
