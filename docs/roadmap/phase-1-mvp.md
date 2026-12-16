# Phase 1 - MVP (Bootstrap & Core Config)

**Project:** `xnest-kit` | **Phase:** P1 — MVP (Bootstrap & Core Config) | **Base branch:** `main` | **Status:** ⬜ Planned

> Source of truth: [`docs/roadmap.md`](../roadmap.md). Umbrella IDs `P1-01` … `P1-07` stay in the roadmap; this file lists the final atomic split (`P1-01a` … `P1-07b`).
> **Format**: `P<phase>-<umbrella><letter>` — one atomic task = one commit; sibling atomic tasks share one branch (branch per umbrella task). Every atomic task uses the 7-field format: `Description`, `CLI(s)`, `Package(s)`, `File(s)/Folder(s)`, `Branch`, `Commit`, `Testing`.
> **Ordering notes**: (a) `P1-01` lands before modules that need typed env/config. (b) `P1-02`/`P1-04`/`P1-05`/`P1-06` are independent after scaffold but share MVP conventions. (c) `P1-07` composes setup helpers and runs last.

## NestJS 12 / xnest-kit lens for this phase

- NestJS 12-first APIs (`enableCsrfProtection`, built-in Swagger setup, Nest throttler patterns).
- Config is typed, Zod-validated, fail-fast; no business rules in config/bootstrap.
- Secure defaults (headers, CSRF off-by-explicit-config where appropriate, rate limits, redacted logs).
- Optional peer deps for integrations (`@nestjs/swagger`, Scalar, redis throttler storage).
- Vitest tests with `vi.fn()` mocks/fakes; no real secrets.

## Step Summary

Deliver the minimum usable `xnest-kit` MVP: env/config, logger, Swagger, security headers, CSRF, rate limit, and a `bootstrapXNestApp` helper that applies a deterministic setup order.

## Atomic Tasks

### `P1-01a` — Add env schema and fail-fast validator
- **Description**: Implement Zod-based env schema helpers (`createEnvSchema`) and `validateEnv()` with readable validation errors. Validation is config-only and fail-fast at boot; no secrets logged. Atomic checks: (a) invalid env throws readable errors, (b) valid env returns typed object, (c) no secret values in errors by default.
- **CLI(s)**: `npm test -- config`
- **Package(s)**: `zod`
- **File(s)/Folder(s)**:
  - **Added**: `src/config/env.validator.ts`, `src/config/config.types.ts`, `src/config/env.validator.spec.ts`
  - **Modified**: `src/config/index.ts`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-1-config-env-validation` (shared with `P1-01b` … `P1-01c`)
- **Commit**: `feat(config): add zod env schema and fail-fast validator`
- **Testing**: `npm test -- config`; `npm run typecheck`.

### `P1-01b` — Add XNestConfigModule forRoot/forRootAsync
- **Description**: Implement `XNestConfigModule.forRoot/forRootAsync` with typed options and config getter/service helper. Keep API NestJS-idiomatic and side-effect free except explicit registration. Atomic checks: (a) forRoot/forRootAsync compile, (b) typed getter works, (c) no global mutable state.
- **CLI(s)**: `npm test -- config`
- **Package(s)**: `@nestjs/config` (optional/peer as decided in P0-07)
- **File(s)/Folder(s)**:
  - **Added**: `src/config/config.module.ts`, `src/config/config.module.spec.ts`
  - **Modified**: `src/config/index.ts`, `src/index.ts`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-1-config-env-validation` (shared)
- **Commit**: `feat(config): add typed config module with forRoot and forRootAsync`
- **Testing**: `npm test -- config`; `npm run build`.

### `P1-01c` — Add env presets and example wiring
- **Description**: Add presets for app/db/redis/mail/auth env groups and wire config into the example app. Presets are data shapes/defaults only, not business rules. Atomic checks: (a) presets compose with schema helper, (b) example boots with validated env, (c) invalid env fails fast.
- **CLI(s)**: `npm run test:e2e --workspace=examples/nest12-app`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/config/presets.ts`
  - **Modified**: `src/config/index.ts`, `examples/nest12-app/src/app.module.ts`, `examples/nest12-app/.env.example` (if added)
  - **Deleted**: None
- **Branch**: `feat/phase-1-config-env-validation` (shared)
- **Commit**: `feat(config): add env presets and example app wiring`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P1-02a` — Add logger options and request-context helpers
- **Description**: Define logger options (level, pretty, redact paths, requestId header) and request-id/correlation-id helpers/middleware. Use safe defaults and no PII logging. Atomic checks: (a) request id generated/preserved, (b) redact defaults include secrets/tokens/cookies, (c) options typed.
- **CLI(s)**: `npm test -- logger`
- **Package(s)**: `pino`, `pino-http`, `pino-pretty` (adapter only if needed)
- **File(s)/Folder(s)**:
  - **Added**: `src/logger/logger.options.ts`, `src/logger/request-context.ts`, `src/logger/redact.ts`, `src/logger/logger.options.spec.ts`
  - **Modified**: `src/logger/index.ts`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-1-logger` (shared with `P1-02b` … `P1-02c`)
- **Commit**: `feat(logger): add logger options and request context helpers`
- **Testing**: `npm test -- logger`.

### `P1-02b` — Add pino logger adapter and module
- **Description**: Implement pino logger adapter/service and `forRoot/forRootAsync` module wiring for Nest logger interface. Ensure env-aware pretty transport is opt-in/dev-safe. Atomic checks: (a) module registers providers, (b) adapter implements required methods, (c) no secret fields logged.
- **CLI(s)**: `npm test -- logger`
- **Package(s)**: `pino`, `pino-http`
- **File(s)/Folder(s)**:
  - **Added**: `src/logger/logger.service.ts`, `src/logger/logger.module.ts`, `src/logger/logger.module.spec.ts`
  - **Modified**: `src/logger/index.ts`, `src/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-1-logger` (shared)
- **Commit**: `feat(logger): add pino logger module and nest adapter`
- **Testing**: `npm test -- logger`; `npm run build`.

### `P1-02c` — Add redaction/request-id tests and example wiring
- **Description**: Add unit tests for redaction and request-id propagation and wire logger into the example app. Use `vi.fn()` for transport/output spies where needed. Atomic checks: (a) sensitive keys redacted, (b) request id propagated, (c) example boots.
- **CLI(s)**: `npm run test:e2e --workspace=examples/nest12-app`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/logger/redact.spec.ts`
  - **Modified**: `examples/nest12-app/src/app.module.ts`, `src/logger/logger.module.spec.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-1-logger` (shared)
- **Commit**: `test(logger): cover redaction and request id propagation`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P1-03a` — Add OpenAPI options and Swagger setup helper
- **Description**: Define OpenAPI options and implement `setupOpenApi()` using Nest built-in Swagger APIs confirmed in P0-07. Support title/version/path/docs/auth config mapping. Atomic checks: (a) Swagger doc builds, (b) setup is opt-in, (c) no hard dependency on Scalar.
- **CLI(s)**: `npm test -- swagger`
- **Package(s)**: `@nestjs/swagger` (peer)
- **File(s)/Folder(s)**:
  - **Added**: `src/swagger/swagger.options.ts`, `src/swagger/setup-openapi.ts`, `src/swagger/setup-openapi.spec.ts`
  - **Modified**: `src/swagger/index.ts`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-1-swagger-scalar` (shared with `P1-03b`)
- **Commit**: `feat(swagger): add nest swagger setup helper`
- **Testing**: `npm test -- swagger`; `npm run typecheck`.

### `P1-03b` — Add optional Scalar UI and example wiring
- **Description**: Add optional Scalar UI mount behind option/peer-dependency check and wire Swagger setup into the example app. Scalar remains optional; missing peer should produce clear error only when enabled. Atomic checks: (a) disabled mode no-ops, (b) enabled mode mounts reference path, (c) example serves docs.
- **CLI(s)**: `npm run start:dev --workspace=examples/nest12-app`
- **Package(s)**: `@scalar/nestjs-api-reference` (optional peer)
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `src/swagger/setup-openapi.ts`, `src/swagger/setup-openapi.spec.ts`, `examples/nest12-app/src/main.ts`, `docs/compatibility-matrix.md`
  - **Deleted**: None
- **Branch**: `feat/phase-1-swagger-scalar` (shared)
- **Commit**: `feat(swagger): add optional scalar ui wiring`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P1-04a` — Add security headers options and setup helper
- **Description**: Implement `setupSecurityHeaders(app, opts)` with secure defaults via helmet and env-aware behavior. Expose disable/no-op option for controlled cases. Atomic checks: (a) defaults applied, (b) disable works, (c) no secrets/env leaks.
- **CLI(s)**: `npm test -- security-headers`
- **Package(s)**: `helmet`
- **File(s)/Folder(s)**:
  - **Added**: `src/security-headers/security-headers.options.ts`, `src/security-headers/setup-security-headers.ts`, `src/security-headers/setup-security-headers.spec.ts`
  - **Modified**: `src/security-headers/index.ts`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-1-security-headers` (shared with `P1-04b`)
- **Commit**: `feat(security): add security headers setup helper`
- **Testing**: `npm test -- security-headers`.

### `P1-04b` — Wire security headers into example app
- **Description**: Wire security headers setup into the example app bootstrap path and document defaults. Atomic checks: (a) example boots with headers enabled, (b) opt-out path works, (c) tests cover option mapping.
- **CLI(s)**: `npm run test:e2e --workspace=examples/nest12-app`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `examples/nest12-app/src/main.ts`, `README.md`
  - **Deleted**: None
- **Branch**: `feat/phase-1-security-headers` (shared)
- **Commit**: `docs(example): wire security headers into example app`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P1-05a` — Add CSRF options and NestJS 12 wrapper
- **Description**: Implement `setupCsrf(app, opts)` mapping to NestJS 12 built-in `enableCsrfProtection` (signature confirmed in P0-07). Support enable/disable and safe option passthrough. Atomic checks: (a) uses built-in API only, (b) disabled path no-ops, (c) unknown/unsupported options guarded.
- **CLI(s)**: `npm test -- csrf`
- **Package(s)**: None (NestJS built-in)
- **File(s)/Folder(s)**:
  - **Added**: `src/csrf/csrf.options.ts`, `src/csrf/setup-csrf.ts`, `src/csrf/setup-csrf.spec.ts`
  - **Modified**: `src/csrf/index.ts`, `docs/compatibility-matrix.md`
  - **Deleted**: None
- **Branch**: `feat/phase-1-csrf` (shared with `P1-05b`)
- **Commit**: `feat(csrf): add csrf setup wrapper for nestjs built-in protection`
- **Testing**: `npm test -- csrf`.

### `P1-05b` — Wire CSRF into example app and docs
- **Description**: Wire CSRF setup into example app and document usage/limitations. Atomic checks: (a) example boots with CSRF config, (b) docs mention built-in API, (c) tests cover passthrough.
- **CLI(s)**: `npm run test:e2e --workspace=examples/nest12-app`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `examples/nest12-app/src/main.ts`, `README.md`
  - **Deleted**: None
- **Branch**: `feat/phase-1-csrf` (shared)
- **Commit**: `docs(example): wire csrf setup into example app`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P1-06a` — Add rate-limit module with in-memory defaults
- **Description**: Implement `XNestRateLimitModule` (or equivalent) wrapping Nest throttler with secure in-memory defaults and typed options. Atomic checks: (a) forRoot/forRootAsync work, (b) defaults are safe, (c) module exports are minimal.
- **CLI(s)**: `npm test -- rate-limit`
- **Package(s)**: `@nestjs/throttler`
- **File(s)/Folder(s)**:
  - **Added**: `src/rate-limit/rate-limit.options.ts`, `src/rate-limit/rate-limit.module.ts`, `src/rate-limit/rate-limit.module.spec.ts`
  - **Modified**: `src/rate-limit/index.ts`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-1-rate-limit` (shared with `P1-06b`)
- **Commit**: `feat(rate-limit): add throttler module with safe defaults`
- **Testing**: `npm test -- rate-limit`.

### `P1-06b` — Add optional Redis store and example wiring
- **Description**: Add optional Redis/Valkey storage adapter wiring behind peer dependency/option and wire into example app. Atomic checks: (a) memory store default works, (b) redis store selected only when configured, (c) missing peer gives clear error.
- **CLI(s)**: `npm run test:e2e --workspace=examples/nest12-app`
- **Package(s)**: `@nestjs/throttler-storage-redis` (optional peer)
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `src/rate-limit/rate-limit.module.ts`, `src/rate-limit/rate-limit.module.spec.ts`, `examples/nest12-app/src/app.module.ts`, `docs/compatibility-matrix.md`
  - **Deleted**: None
- **Branch**: `feat/phase-1-rate-limit` (shared)
- **Commit**: `feat(rate-limit): add optional redis store and example wiring`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P1-07a` — Add bootstrapXNestApp options and deterministic setup order
- **Description**: Implement `bootstrapXNestApp` with typed options and deterministic setup order (security headers, CORS, CSRF, pipes/filters/interceptors as configured, swagger, shutdown hooks). No hidden globals. Atomic checks: (a) option defaults are safe, (b) order is deterministic and tested, (c) helpers are opt-in.
- **CLI(s)**: `npm test -- bootstrap`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/core/bootstrap.options.ts`, `src/core/bootstrap.ts`, `src/core/bootstrap.spec.ts`, `src/core/tokens.ts`
  - **Modified**: `src/core/index.ts`, `src/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-1-bootstrap` (shared with `P1-07b`)
- **Commit**: `feat(core): add bootstrapXNestApp with deterministic setup order`
- **Testing**: `npm test -- bootstrap`.

### `P1-07b` — Integrate MVP helpers and update example app
- **Description**: Integrate config/logger/swagger/security/csrf/rate-limit setup into bootstrap flow and update the example app to use `bootstrapXNestApp`. Atomic checks: (a) example boots via helper, (b) setup options can disable features, (c) smoke bench still runs.
- **CLI(s)**: `npm run bench:smoke`, `npm run test:e2e --workspace=examples/nest12-app`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `src/core/bootstrap.ts`, `examples/nest12-app/src/main.ts`, `examples/nest12-app/src/app.module.ts`, `README.md`
  - **Deleted**: None
- **Branch**: `feat/phase-1-bootstrap` (shared)
- **Commit**: `feat(core): integrate mvp helpers into bootstrap example`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build && npm run bench:smoke`.

## Phase Gate (end of phase)

- [ ] Full unit tests + coverage pass: `npm run lint && npm run typecheck && npm test && npm run build`.
- [ ] Example app demonstrates MVP setup (Express default, Fastify smoke profile).
- [ ] `config`, `logger`, `swagger`, `security-headers`, `csrf`, `rate-limit`, `core` exports are buildable and tested.
- [ ] No secrets/PII in code, logs, tests, or docs.
- [ ] Each atomic commit pushed on its umbrella branch; PRs merged into `main` in this exact order:
  `P1-01a` → `P1-01b` → `P1-01c` → `P1-02a` → `P1-02b` → `P1-02c` → `P1-03a` → `P1-03b` → `P1-04a` → `P1-04b` → `P1-05a` → `P1-05b` → `P1-06a` → `P1-06b` → `P1-07a` → `P1-07b`.
- [ ] Status for umbrella IDs `P1-01` … `P1-07` set to `✅ Done` in [`docs/roadmap.md`](../roadmap.md) (atomic IDs tracked here).
