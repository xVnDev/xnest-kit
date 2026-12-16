# xnest-kit Roadmap

## Goal
Build and publish [`xnest-kit`](https://www.npmjs.com/package/xnest-kit), a NestJS 12 utility package that provides plug-and-play config/modules for bootstrapping new NestJS projects quickly, consistently, and safely.

## Metadata
- **Last updated**: 2026-12-16
- **Status**: Planning

## Common Project Setup
- **Package**: single npm package `xnest-kit` with subpath exports (tree-shake friendly, optional peer dependencies).
- **Target**: NestJS **12.x (latest verified in Phase 0)**, Node LTS, TypeScript strict, CJS + ESM + d.ts.
- **Package manager**: npm (npm workspaces for `examples/*`).
- **Repo layout**:
  - `src/<module>/` - module source (one folder per subpath)
  - `src/index.ts` - root exports
  - `examples/nest12-app/` - smoke/integration example
  - `bench/` + `scripts/bench/` - benchmark baselines/scripts
  - `test/` - e2e/integration tests
  - `docs/` - roadmap and module docs
- **Tooling**: TypeScript strict, tsup/unbuild, ESLint, Prettier, Vitest, Changesets.
- **Core scripts (target)**: `build`, `lint`, `typecheck`, `test`, `test:e2e`, `format`, `format:check`, `bench`, `bench:smoke`, `bench:compare`.
- **CI**: GitHub Actions (`lint`, `typecheck`, `test`, `build`, `bench:smoke`) + release workflow.
- **Publish**: npm public package, Changesets for version/changelog.

## Versioning & Release Strategy
- **Current npm status**: `xnest-kit@0.0.6` already published.
- **Policy**: align package version with NestJS major: **`12.x.y`**.
  - `12` = NestJS major compatibility.
  - `x` = feature/minor release.
  - `y` = patch/fix.
- **Migration**: `0.0.6` -> `12.0.0-next.*` (dist-tag `next`) -> `12.0.0` (dist-tag `latest`) after Phase 0-3 baseline is stable.
- **Peer deps**: `@nestjs/common` / `@nestjs/core` aligned to NestJS 12 (`^12.x.x`, exact range finalized in Phase 0).

## Common Module Conventions
- **API shape**: `XxxModule.forRoot(options)`, `XxxModule.forRootAsync({ useFactory/useClass/useExisting, inject })`, and `register()` when per-scope registration is needed.
- **Config**: typed options interface + Zod schema validation + fail-fast on boot.
- **DI**: explicit tokens/constants (`XNEST_*_OPTIONS`), exports only public services/helpers.
- **Optional deps**: heavy/integration deps are optional peer dependencies; modules are imported via subpath exports.
- **Defaults**: secure-by-default, opt-in features, env-aware behavior.
- **Compatibility**: NestJS 12 built-in adapter behavior preferred (no custom Express/Fastify CSRF/Swagger adapter logic unless required).
- **Observability**: request-id/correlation-id propagation, redact sensitive fields.

## Phase 0 Verification (before coding)
- Confirm exact latest NestJS 12.x versions and peer dependency ranges.
- Confirm official NestJS 12 package names/APIs for: `@nestjs/i18n`, `@nestjs/mail`, `@nestjs/authentication`, `@nestjs/authorization`, `@nestjs/storage`.
- Confirm NestJS 12 built-in CSRF API (`enableCsrfProtection`) and Swagger setup API for selected version.
- Confirm Valkey/Postgres replica options for selected clients (TypeORM + ioredis/redis client).

## Phase Index
| Phase | File | Focus | Status | Completion Date | Release Version |
|---|---|---|---|---|---|
| Phase 0 | [phase-0-foundation.md](./roadmap/phase-0-foundation.md) | Foundation, tooling, CI/release, benchmark, Nest 12 verification | TODO | - | - |
| Phase 1 | [phase-1-mvp.md](./roadmap/phase-1-mvp.md) | MVP bootstrap/config/logger/swagger/security/csrf/rate-limit | TODO | - | - |
| Phase 2 | [phase-2-infra.md](./roadmap/phase-2-infra.md) | TypeORM/Valkey/queue/i18n/mail/storage/observe (replica topology) | TODO | - | - |
| Phase 3 | [phase-3-commons.md](./roadmap/phase-3-commons.md) | Common DTO/validation/errors/interceptors/templates | TODO | - | - |
| Phase 4 | [phase-4-security-auth.md](./roadmap/phase-4-security-auth.md) | Security core + auth adapters on NestJS authentication/authorization | TODO | - | - |
| Phase 5 | [phase-5-advanced.md](./roadmap/phase-5-advanced.md) | Mail queue, Excel, payment, reliability integrations | TODO | - | - |
| Phase 6 | [phase-6-hardening.md](./roadmap/phase-6-hardening.md) | E2E hardening, bench gates, docs, stable 12.x release | TODO | - | - |

## Task Backlog (Canonical IDs)

> Source of truth for task IDs. Each umbrella ID maps to one phase file; atomic IDs (`P<phase>-<umbrella><letter>`) are defined in the phase file.
> Format: `P<phase>-<umbrella>` = umbrella task (one branch, one PR), `P<phase>-<umbrella><letter>` = atomic task (one commit).

### Phase 0 - Foundation & Release Baseline
| ID | Task | Status |
|---|---|---|
| P0-01 | Initialize xnest-kit package scaffold | ⬜ Planned |
| P0-02 | Add build, lint, format, and test tooling | ⬜ Planned |
| P0-03 | Define subpath exports and module skeleton | ⬜ Planned |
| P0-04 | Add CI pipeline and Changesets publishing | ⬜ Planned |
| P0-05 | Add benchmark scripts and baseline workflow | ⬜ Planned |
| P0-06 | Add NestJS 12 smoke example app | ⬜ Planned |
| P0-07 | Add compatibility matrix and NestJS 12 verification notes | ⬜ Planned |
| P0-08 | Align package versioning with NestJS 12 | ⬜ Planned |

### Phase 1 - MVP (Bootstrap & Core Config)
| ID | Task | Status |
|---|---|---|
| P1-01 | Add Zod env validation and typed config module | ⬜ Planned |
| P1-02 | Add pino logger module with request context | ⬜ Planned |
| P1-03 | Add Nest Swagger setup with optional Scalar UI | ⬜ Planned |
| P1-04 | Add security headers setup helper | ⬜ Planned |
| P1-05 | Add CSRF setup using NestJS 12 built-in protection | ⬜ Planned |
| P1-06 | Add rate-limit module with optional Redis store | ⬜ Planned |
| P1-07 | Add `bootstrapXNestApp` helper | ⬜ Planned |

### Phase 2 - Production Infrastructure (Replica Topology)
| ID | Task | Status |
|---|---|---|
| P2-01 | Add Postgres module with primary/read-replica support | ⬜ Planned |
| P2-02 | Add Valkey cache module with replica topology | ⬜ Planned |
| P2-03 | Add BullMQ queue module with shared Valkey connection | ⬜ Planned |
| P2-04 | Add thin wrapper module for `@nestjs/i18n` | ⬜ Planned |
| P2-05 | Add thin wrapper module for `@nestjs/mail` | ⬜ Planned |
| P2-06 | Add simple wrapper module for `@nestjs/storage` | ⬜ Planned |
| P2-07 | Add OpenTelemetry observability module | ⬜ Planned |
| P2-08 | Add production infra example and replica config | ⬜ Planned |

### Phase 3 - Commons (DTO, Validation, Errors, Interceptors)
| ID | Task | Status |
|---|---|---|
| P3-01 | Add Zod validation pipe and DTO helpers | ⬜ Planned |
| P3-02 | Add common pagination and query DTO schemas | ⬜ Planned |
| P3-03 | Add i18n-aware exception filter and error contract | ⬜ Planned |
| P3-04 | Add timing and logging interceptors | ⬜ Planned |
| P3-05 | Add multi-language email templates foundation | ⬜ Planned |

### Phase 4 - Security & Auth (Opt-in)
| ID | Task | Status |
|---|---|---|
| P4-01 | Add password policy, hash, and breach check services | ⬜ Planned |
| P4-02 | Add login attempts and security events services | ⬜ Planned |
| P4-03 | Add security and account notification services | ⬜ Planned |
| P4-04 | Add authentication and authorization adapters | ⬜ Planned |
| P4-05 | Add auth stores and account flow handlers | ⬜ Planned |

### Phase 5 - Advanced Services & Integrations
| ID | Task | Status |
|---|---|---|
| P5-01 | Add queue-backed mail delivery | ⬜ Planned |
| P5-02 | Add Excel import/export service | ⬜ Planned |
| P5-03 | Add payment provider abstraction | ⬜ Planned |
| P5-04 | Add health, idempotency, and reliability utilities | ⬜ Planned |

### Phase 6 - Hardening, Docs, 12.0.0 Stable
| ID | Task | Status |
|---|---|---|
| P6-01 | Add Testcontainers and adapter matrix E2E coverage | ⬜ Planned |
| P6-02 | Add benchmark regression gate and baseline update flow | ⬜ Planned |
| P6-03 | Publish stable 12.x docs, migration guide, and API reference | ⬜ Planned |

## Global Risks
- NestJS 12 package name/API drift (especially mail/storage/authentication/authorization/i18n).
- Built-in CSRF/Swagger option signatures may differ by exact NestJS 12 version.
- Replica semantics (read/write routing, failover) must be explicit for Postgres and Valkey.
- Optional peer dependencies must stay optional to avoid heavy installs for unused modules.
- Auth scope must remain adapter-based; security core should be usable without auth framework lock-in.
