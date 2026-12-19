# Roadmap (Phase 0 → config-only 12.1.2)

This roadmap tracks phase-0 compatibility and release-readiness work for `xnest-kit`.
It is intentionally narrow: verify NestJS 12 module APIs, document safe fallbacks,
and expose only thin config helpers on top of first-party modules.

## P0-07 Compatibility matrix

- **P0-07a (done):** Record verified NestJS 12 core versions and peer ranges in `docs/compatibility-matrix.md`.
- **P0-07b (done):** Record official NestJS 12 module APIs and fallback paths; the
  configured surfaces now call those APIs directly (see the compatibility matrix).
- **P0-07c (done):** Record Postgres/Valkey replica-client assumptions and operational
  risks. `typeormConfig` maps `DATABASE_URLS` to native replication, and `cacheConfig`
  uses the first Redis URL as a blocking primary with the rest as non-blocking
  fallbacks. Neither claims automatic failover or replica-read correctness.

## Config-only surfaces shipped in 12.1.2

- `typeormConfig`, `cacheConfig`, `queueConfig`, `i18nConfig`, `mailConfig`,
  `storageConfig` and `observeConfig` are callable `registerAs` namespaces with
  zod-validated env defaults and caller overrides applied last.
- `loggerConfig`, `securityConfig`, `swaggerConfig` and `throttleConfig` keep their
  existing ready-to-use callable API.
- Shared namespace helpers live in `src/common/config.ts`; no wrapper modules or
  custom DI tokens are introduced.

## Still planned

- `auth`, `templates` and `integrations` remain placeholder subpaths. Applications
  should use the first-party Nest packages directly until real config helpers land.
- Failover, Sentinel/Cluster topology discovery and replica-read routing remain
  application concerns; no claim of automatic replica correctness is made.

## Scope notes

- Target line: NestJS 12.x only (no speculative support claims).
- New subpaths must follow verified official signatures captured in the compatibility matrix.
- Fallbacks must preserve behavior/security constraints (CSRF protection, schema validation, explicit config) and be marked as fallbacks, not primary API.
- Every changeset must update the README feature/status table and the relevant docs in the same change.
