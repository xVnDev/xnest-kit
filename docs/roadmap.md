# Roadmap (Phase 0)

This roadmap tracks phase-0 compatibility and release-readiness work for `xnest-kit`.
It is intentionally narrow: verify NestJS 12 module APIs and document safe fallbacks
before adding wrapper implementations.

## P0-07 Compatibility matrix

- **P0-07a (done):** Record verified NestJS 12 core versions and peer ranges in `docs/compatibility-matrix.md`.
- **P0-07b (this change):** Record official NestJS 12 module API/CSRF/Swagger signatures and fallback paths when a first-party module is not used.
- **P0-07c (next):** Record Postgres/Valkey replica-client assumptions and operational risks.

## Scope notes

- Target line: NestJS 12.x only (no speculative support claims).
- Wrapper work must follow verified official signatures captured in the compatibility matrix.
- Fallbacks must preserve behavior/security constraints (CSRF protection, schema validation, explicit config) and be marked as fallbacks, not primary API.
