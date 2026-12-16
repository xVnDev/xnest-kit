# Phase 4 - Security & Auth (Opt-in)

**Project:** `xnest-kit` | **Phase:** P4 — Security & Auth (Opt-in) | **Base branch:** `main` | **Status:** ⬜ Planned

> Source of truth: [`docs/roadmap.md`](../roadmap.md). Umbrella IDs `P4-01` … `P4-05` stay in the roadmap; this file lists the final atomic split (`P4-01a` … `P4-05c`).
> **Format**: `P<phase>-<umbrella><letter>` — one atomic task = one commit; sibling atomic tasks share one branch (branch per umbrella task). Every atomic task uses the 7-field format: `Description`, `CLI(s)`, `Package(s)`, `File(s)/Folder(s)`, `Branch`, `Commit`, `Testing`.
> **Ordering notes**: (a) `P4-01` establishes core password services before auth flows. (b) `P4-02` provides attempt/event primitives used by handlers/listeners. (c) `P4-03` depends on mail/templates from P2/P3. (d) `P4-04` adapters depend on P0-07 API verification. (e) `P4-05` composes stores/handlers after core services.

## NestJS 12 / xnest-kit lens for this phase

- Security core must be usable without forcing an auth framework.
- Auth is opt-in and adapter-based on `@nestjs/authentication` / `@nestjs/authorization` (as confirmed in P0-07).
- No secrets/PII in code or logs; tokens/passwords are never logged; breach checks use k-anonymity.
- Password hashing uses argon2id; policy/breach checks are explicit services.
- Vitest uses `vi.fn()` for providers/repos/mail; no real network calls in unit tests.

## Step Summary

Deliver reusable security primitives (password policy/hash/breach, login attempts, security events, notifications) and opt-in auth adapters/handlers for JWT/session/API key/passkey/email verification/password reset/magic-link flows.

## Atomic Tasks

### `P4-01a` — Add password policy and hash services
- **Description**: Implement `PasswordPolicyService` and `PasswordHashService` (argon2id) with typed options and violations. Atomic checks: (a) policy returns typed violations, (b) hash/verify/needsRehash work, (c) no plaintext passwords logged.
- **CLI(s)**: `npm test -- security`
- **Package(s)**: `argon2`
- **File(s)/Folder(s)**:
  - **Added**: `src/security/security.options.ts`, `src/security/password/password-policy.service.ts`, `src/security/password/password-hash.service.ts`, `src/security/password/password-policy.service.spec.ts`
  - **Modified**: `src/security/index.ts`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-4-password-security` (shared with `P4-01b` … `P4-01c`)
- **Commit**: `feat(security): add password policy and argon2 hash services`
- **Testing**: `npm test -- security`.

### `P4-01b` — Add breach check service and provider interface
- **Description**: Implement `BreachCheckService` with HIBP k-anonymity provider interface, timeout, and cache-safe defaults. Atomic checks: (a) only hash prefix sent, (b) timeout/failure behavior configurable, (c) provider mocked in tests.
- **CLI(s)**: `npm test -- security`
- **Package(s)**: `undici` (or Node fetch based on runtime target)
- **File(s)/Folder(s)**:
  - **Added**: `src/security/password/breach-check.service.ts`, `src/security/password/breach-check.service.spec.ts`
  - **Modified**: `src/security/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-4-password-security` (shared)
- **Commit**: `feat(security): add hibp k-anonymity breach check service`
- **Testing**: `npm test -- security`.

### `P4-01c` — Add SecurityModule exports and wiring
- **Description**: Export password services via `SecurityModule.forRoot/forRootAsync` and wire options/tokens. Atomic checks: (a) module compiles standalone, (b) services injectable, (c) no auth dependency.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/security/security.module.ts`, `src/security/security.module.spec.ts`
  - **Modified**: `src/security/index.ts`, `src/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-4-password-security` (shared)
- **Commit**: `feat(security): export password services via security module`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P4-02a` — Add security event contracts and repository interface
- **Description**: Define security event types/payload contract and repository interface with in-memory adapter for tests. Atomic checks: (a) event types cover login/reset/lockout, (b) payloads avoid PII/secrets, (c) interface supports record/query.
- **CLI(s)**: `npm test -- security-events`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/security/events/security-events.types.ts`, `src/security/events/security-events.repository.ts`, `src/security/events/index.ts`
  - **Modified**: `src/security/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-4-security-events` (shared with `P4-02b` … `P4-02c`)
- **Commit**: `feat(security): add security event contracts and repository interface`
- **Testing**: `npm test -- security-events`.

### `P4-02b` — Add security events and login attempts services
- **Description**: Implement `SecurityEventsService` and `LoginAttemptsService` (increment/check/reset/lockout window) with Redis-backed store option. Atomic checks: (a) lockout threshold enforced, (b) reset clears attempts, (c) store calls mocked with `vi.fn()`.
- **CLI(s)**: `npm test -- security-events`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/security/events/security-events.service.ts`, `src/security/login-attempts/login-attempts.service.ts`, `src/security/login-attempts/login-attempts.service.spec.ts`
  - **Modified**: `src/security/security.module.ts`, `src/security/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-4-security-events` (shared)
- **Commit**: `feat(security): add login attempts and security events services`
- **Testing**: `npm test -- security-events`.

### `P4-02c` — Add retention cleanup and module wiring
- **Description**: Add retention job/cleanup service (TTL/config driven) and export services from module. Atomic checks: (a) cleanup respects config, (b) no-op when disabled, (c) tests cover retention.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/security/events/security-events-retention.job.ts`, `src/security/events/security-events.service.spec.ts`
  - **Modified**: `src/security/security.module.ts`, `src/security/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-4-security-events` (shared)
- **Commit**: `feat(security): add security event retention cleanup`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P4-03a` — Add account mail and security notification services
- **Description**: Implement `AccountMailService` using mail + templates modules and `SecurityNotificationsService` for security/account events. Atomic checks: (a) mail/template deps mocked, (b) no secrets in payloads, (c) notifications opt-in/configurable.
- **CLI(s)**: `npm test -- notifications`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/security/notifications/account-mail.service.ts`, `src/security/notifications/security-notifications.service.ts`, `src/security/notifications/security-notifications.service.spec.ts`
  - **Modified**: `src/security/index.ts`, `src/mail/mail.service.ts`, `src/templates/template.registry.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-4-security-notifications` (shared with `P4-03b`)
- **Commit**: `feat(security): add account mail and security notification services`
- **Testing**: `npm test -- notifications`.

### `P4-03b` — Add notification listener and throttling hooks
- **Description**: Add account notification listener(s) and throttling/dedup hooks to avoid notification spam. Atomic checks: (a) duplicate events throttled, (b) listener wiring optional, (c) tests cover dedup.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/security/notifications/account-notifications.listener.ts`, `src/security/notifications/index.ts`
  - **Modified**: `src/security/security.module.ts`, `src/security/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-4-security-notifications` (shared)
- **Commit**: `feat(security): add account notification listener with dedup hooks`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P4-04a` — Add auth module options and adapter contracts
- **Description**: Define auth module options and adapter contracts for JWT/session/API key/policy mapping based on P0-07 confirmed APIs. Atomic checks: (a) adapters optional/toggleable, (b) no forced passport dependency unless required, (c) options typed.
- **CLI(s)**: `npm test -- auth`
- **Package(s)**: `@nestjs/authentication`, `@nestjs/authorization` (peers/optional as confirmed)
- **File(s)/Folder(s)**:
  - **Added**: `src/auth/auth.options.ts`, `src/auth/auth.types.ts`, `src/auth/auth.module.spec.ts`
  - **Modified**: `src/auth/index.ts`, `package.json`, `docs/compatibility-matrix.md`
  - **Deleted**: None
- **Branch**: `feat/phase-4-auth-adapters` (shared with `P4-04b` … `P4-04c`)
- **Commit**: `feat(auth): add auth options and adapter contracts`
- **Testing**: `npm test -- auth`.

### `P4-04b` — Add JWT, session, and API key adapters
- **Description**: Implement JWT/session/API key adapters and guard integration with minimal dependencies. Atomic checks: (a) each adapter can be enabled independently, (b) missing deps give clear errors, (c) tokens/keys never logged.
- **CLI(s)**: `npm test -- auth`
- **Package(s)**: `@nestjs/passport`, `passport`, `@nestjs/jwt` only if required by confirmed API
- **File(s)/Folder(s)**:
  - **Added**: `src/auth/jwt-auth.adapter.ts`, `src/auth/session-auth.adapter.ts`, `src/auth/api-key-auth.adapter.ts`
  - **Modified**: `src/auth/index.ts`, `src/auth/auth.module.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-4-auth-adapters` (shared)
- **Commit**: `feat(auth): add jwt session and api key adapters`
- **Testing**: `npm test -- auth`.

### `P4-04c` — Add AuthModule wiring and policy helpers
- **Description**: Implement `AuthModule.forRoot/forRootAsync`, adapter registration, and authorization policy/decorator helpers (role/permission mapping). Atomic checks: (a) module exports stable, (b) policy helpers typed, (c) no business rules embedded.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/auth/auth.module.ts`, `src/auth/policies.ts`
  - **Modified**: `src/auth/index.ts`, `src/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-4-auth-adapters` (shared)
- **Commit**: `feat(auth): add auth module wiring and policy helpers`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P4-05a` — Add auth store interfaces and API key repository
- **Description**: Define store interfaces for sessions/tokens/api keys/passkeys and implement `ApiKeysRepository` (create/rotate/revoke/verify hash). Atomic checks: (a) API keys stored hashed, (b) rotation/revocation tested, (c) no plaintext key persisted.
- **CLI(s)**: `npm test -- auth-handlers`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/auth/stores/auth-store.types.ts`, `src/auth/stores/api-keys.repository.ts`, `src/auth/stores/api-keys.repository.spec.ts`
  - **Modified**: `src/auth/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-4-auth-flows` (shared with `P4-05b` … `P4-05c`)
- **Commit**: `feat(auth): add auth store interfaces and api key repository`
- **Testing**: `npm test -- auth-handlers`.

### `P4-05b` — Add verification/reset/magic-link/passkey handlers
- **Description**: Implement email verification, password reset, magic-link, and passkey account handlers with token lifecycle rules and security checks. Atomic checks: (a) tokens single-use/expiry enforced, (b) reset uses policy+breach checks, (c) passkey is optional peer.
- **CLI(s)**: `npm test -- auth-handlers`
- **Package(s)**: `@simplewebauthn/server` (optional peer for passkey)
- **File(s)/Folder(s)**:
  - **Added**: `src/auth/handlers/auth-email-verification.handler.ts`, `src/auth/handlers/auth-password-reset.handler.ts`, `src/auth/handlers/auth-magic-link.handler.ts`, `src/auth/handlers/passkey-accounts.handler.ts`, `src/auth/handlers/auth-handlers.spec.ts`
  - **Modified**: `src/auth/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-4-auth-flows` (shared)
- **Commit**: `feat(auth): add account verification reset magic-link and passkey handlers`
- **Testing**: `npm test -- auth-handlers`.

### `P4-05c` — Add TypeORM store and security listener wiring
- **Description**: Add optional `TypeOrmAuthenticationStore` and wire auth security listener to record events/login attempts/notifications. Atomic checks: (a) TypeORM store optional, (b) listener emits no secrets, (c) module wiring tested.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/auth/stores/typeorm-authentication.store.ts`, `src/auth/listeners/auth-security.listener.ts`
  - **Modified**: `src/auth/auth.module.ts`, `src/auth/index.ts`, `src/security/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-4-auth-flows` (shared)
- **Commit**: `feat(auth): wire typeorm auth store and security listener`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

## Phase Gate (end of phase)

- [ ] Full unit tests + coverage pass: `npm run lint && npm run typecheck && npm test && npm run build`.
- [ ] `xnest-kit/security` is usable independently (no forced auth framework).
- [ ] `xnest-kit/auth` provides opt-in adapters/handlers and passes tests.
- [ ] Password policy/hash/breach/login-attempts/security events flows are tested.
- [ ] No secrets/PII in code, logs, tests, or docs.
- [ ] Each atomic commit pushed on its umbrella branch; PRs merged into `main` in this exact order:
  `P4-01a` → `P4-01b` → `P4-01c` → `P4-02a` → `P4-02b` → `P4-02c` → `P4-03a` → `P4-03b` → `P4-04a` → `P4-04b` → `P4-04c` → `P4-05a` → `P4-05b` → `P4-05c`.
- [ ] Status for umbrella IDs `P4-01` … `P4-05` set to `✅ Done` in [`docs/roadmap.md`](../roadmap.md) (atomic IDs tracked here).
