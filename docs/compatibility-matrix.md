# Compatibility matrix (NestJS 12)

Verified: 2026-12-16 (npm registry lookups from this repository).

## Scope

Phase 0 records the verified NestJS 12 package line, official module APIs, and
replica-client assumptions used by `xnest-kit`. This document is evidence, not a
promise that every module is already implemented in this package.

## NestJS 12 core packages (P0-07a)

| Package                    | Latest verified 12.x | Engines (npm metadata)                 | Peer highlights (npm metadata)                                                                                                            | Notes                                                                       |
| -------------------------- | -------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `@nestjs/common`           | `12.7.2`             | `node >=20.11`                         | `rxjs ^7.1.0`, `reflect-metadata ^0.1.12 \|\| ^0.2.0`, optional `class-validator >=0.13.2`, optional `class-transformer >=0.4.1`          | Core Nest package.                                                          |
| `@nestjs/core`             | `12.7.2`             | `node >=20`                            | `@nestjs/common ^12.0.0`, `reflect-metadata ^0.1.12 \|\| ^0.2.0`, `rxjs ^7.1.0`, optional platform/websocket/microservice peers `^12.0.0` | Core Nest package.                                                          |
| `@nestjs/platform-express` | `12.7.2`             | _(not declared; follows Nest 12 line)_ | Nest 12 platform peer line                                                                                                                | Express HTTP adapter.                                                       |
| `@nestjs/platform-fastify` | `12.7.2`             | _(not declared; follows Nest 12 line)_ | Nest 12 platform peer line                                                                                                                | Fastify HTTP adapter.                                                       |
| `@nestjs/platform-node`    | `12.7.2`             | _(not declared; follows Nest 12 line)_ | `@nestjs/common ^12.0.0`, `@nestjs/core ^12.0.0`, `rxjs ^7.1.0`                                                                           | Node `node:http` adapter (recommended by Nest docs for new apps in v12.3+). |
| `@nestjs/testing`          | `12.7.2`             | _(not declared; follows Nest 12 line)_ | Nest 12 testing peer line                                                                                                                 | Used by tests/examples.                                                     |
| `@nestjs/cli`              | `12.0.15`            | _(not declared)_                       | CLI/tooling package                                                                                                                       | Latest 12.x CLI at verification time.                                       |

Evidence commands:

```bash
npm view @nestjs/core@^12 version
npm view @nestjs/common@^12 version
npm view @nestjs/platform-express@^12 version
npm view @nestjs/platform-fastify@^12 version
npm view @nestjs/platform-node@^12 version
npm view @nestjs/testing@^12 version
npm view @nestjs/cli@^12 version
npm view @nestjs/common@12.7.2 engines peerDependencies
npm view @nestjs/core@12.7.2 peerDependencies
npm view @nestjs/platform-node@12.7.2 peerDependencies
```

## Peer/range decision

- **Library target:** NestJS major 12 only (`12.x`).
- **Current package runtime deps:** `@nestjs/common ^12.0.1`, `@nestjs/core ^12.0.1` (kept as-is for now; compatible with verified 12.7.2).
- **Recommended app/dev alignment:** pin or range to the latest verified Nest 12 line when integrating (`^12.7.2` at the time of this record) to avoid mixing older 12.x framework packages with newer platform packages.
- **Node runtime:** `^20.19.0 || >=22.12.0` (package `engines`), which is stricter than Nest core's minimum and compatible with Nest Swagger's declared engine.
- **No speculative ranges:** any package not verified by an npm/docs check is marked `TBD`/`unverified` below; do not publish or document it as supported until verified.

## Official NestJS 12 modules / built-ins (P0-07b)

Verified against NestJS docs (docs.nestjs.com, fetched 2026-12-16) and npm
metadata. These are the official API signatures/shapes to wrap; `xnest-kit` does
not re-implement them.

| Module / surface                   | Verified package line                                                                                           | Official signature / API shape (Nest 12 docs)                                                                                                                                                                                                                                                                                                                                          | Fallback when not used (must preserve behavior)                                                                                                                                                                              |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CSRF protection (built-in)         | Nest core `>=12.1` (`@nestjs/common`/`@nestjs/core` `12.7.2` verified)                                          | `const app = await NestFactory.create(AppModule); app.enableCsrfProtection(options?)`; call before `app.init()`/`app.listen()`; rejects non-`GET/HEAD/OPTIONS` cross-origin requests using `Sec-Fetch-Site`/`Origin`; options include trusted origins/excluded routes per docs.                                                                                                        | Do **not** disable CSRF. Fallback: platform-native CSRF middleware only behind an explicit opt-in profile with same-origin checks, route exclusions documented, and tests proving unsafe cross-origin requests are rejected. |
| OpenAPI / Swagger                  | `@nestjs/swagger@12.1.3` (peer `@nestjs/common/core ^12.0.0`)                                                   | `new DocumentBuilder().setTitle(...).setDescription(...).setVersion(...).addTag(...).build()`; `const documentFactory = () => SwaggerModule.createDocument(app, config, options?)`; `SwaggerModule.setup('api', app, documentFactory, setupOptions?)`; for Fastify also install `@fastify/static`.                                                                                     | Fallback: serve a hand-authored OpenAPI JSON/YAML as a static artifact only for internal/non-public surfaces; keep generation path available. Do not expose undocumented endpoints by default.                               |
| Scalar API Reference (optional UI) | `@scalar/nestjs-api-reference@1.2.50` (engines `node >=22`)                                                     | `app.use('/reference', apiReference({ content }))` or `apiReference({ url: '/openapi.json' })`; set `withFastify: true` for Fastify. Mounted only when `ui: 'scalar'`, with a clear error if the peer is missing.                                                                                                                                                                      | Fallback: keep `ui: 'swagger'` or `ui: false`; generated JSON/YAML remains available and no Scalar import is attempted.                                                                                                      |
| Internationalization               | `@nestjs/i18n@1.0.0` (peer `@nestjs/common/core ^12.1.0`)                                                       | `I18nModule.forRoot({ fallbackLanguage, loaderOptions: { path, watch }, typesOutputPath? })` or `forRootAsync(...)`; inject `I18nService`; translate via `i18n.t('namespace.key', { args })`; supports class-validator/Zod message localization and GraphQL field localization per docs.                                                                                               | Fallback: static locale JSON + explicit translation helper with typed keys; no request-locale mutation of global state. Keep message keys stable for migration to `@nestjs/i18n`.                                            |
| Mail                               | `@nestjs/mail@1.0.0` (peer `@nestjs/common/core ^11.0.0                                                         |                                                                                                                                                                                                                                                                                                                                                                                        | ^12.0.0`)                                                                                                                                                                                                                    | `MailModule.forRoot({ transport, from?, template? })` or `forRootAsync(...)`; define injectable mail classes/templates and send via `MailerService`/mail class API; supports SMTP and HTTP providers (Resend/Postmark/SendGrid/SES) per docs. | Fallback: direct provider SDK/SMTP client behind a local `MailSender` interface with the same payload shape (to/subject/template/data/attachments); keep templates escaped and disable real sends in tests. |
| Authentication                     | `@nestjs/authentication@1.0.0` (peer `@nestjs/common/core ^12.0.0`)                                             | `AuthenticationModule.forRoot({ ...strategies/stores/session/token options })` or `forRootAsync(...)`; use provided guards/decorators/context to read current user; supports sessions, passwords, email verification/reset, JWT access+refresh tokens, TOTP, OIDC, magic links, API keys per docs.                                                                                     | Fallback: purpose-built auth module using Nest guards + `@nestjs/jwt`/passport only when a missing feature blocks; preserve server-side session/token revocation semantics and never store raw secrets/tokens.               |
| Authorization                      | `@nestjs/authorization@1.0.0` (peer `@nestjs/common/core ^12.0.0`, depends on `@nestjs/authentication >=0.1.0`) | `AuthorizationModule.forRoot({})`/`forRootAsync(...)`; define policy/ability classes and enforce with `@Authorize(...)`/guards and injectable authorization service checks.                                                                                                                                                                                                            | Fallback: explicit policy provider interface + guard/decorator pair that evaluates `subject/action/resource` centrally; no inline role string checks scattered across handlers.                                              |
| File storage                       | `@nestjs/storage@1.0.0` (peer `@nestjs/common/core ^12.1.0`)                                                    | `StorageModule.register({ disks: { name: Disk(...) } })` or `registerAsync(...)`; inject disk/storage service and use `put/get/list/delete/url/signedUrl` style disk API; ships local/S3/memory disks (S3 compatible via config).                                                                                                                                                      | Fallback: local adapter implementing the same minimal disk interface (put/get/delete/url) behind DI token; no direct `fs` calls in business services. S3-specific code stays behind adapter boundary.                        |
| Config (supporting)                | `@nestjs/config@12.0.1` supports Nest 12 (`4.0.4` peer is `^10                                                  |                                                                                                                                                                                                                                                                                                                                                                                        | ^11` only)                                                                                                                                                                                                                   | `ConfigModule.forRoot({ isGlobal?, load?, validationSchema?/validate? })`; inject `ConfigService.get(...)`.                                                                                                                                   | Fallback: typed env loader + schema validation at bootstrap (no unvalidated `process.env` reads outside config boundary).                                                                                   |
| Cache (supporting)                 | `@nestjs/cache-manager@12.0.5`                                                                                  | `CacheModule.register({ ttl, ... })`/`registerAsync(...)`; inject `CACHE_MANAGER`.                                                                                                                                                                                                                                                                                                     | Fallback: in-memory cache behind interface; Redis/Valkey adapter only with explicit TTL and key prefixing.                                                                                                                   |
| Rate limiting (supporting)         | `@nestjs/throttler@6.8.0`; optional store `@nest-lab/throttler-storage-redis@1.2.0` + `ioredis@6.2.0`           | `XNestRateLimitModule.forRoot({ ttl, limit, store? })` wraps `ThrottlerModule.forRootAsync(...)`; register `ThrottlerGuard` via `APP_GUARD`. `store: { type: 'redis', url }` is opt-in; in-memory is the default and a missing peer fails with install instructions. The task-named `@nestjs/throttler-storage-redis` is not published on npm; Nest docs link the `@nest-lab` package. | Fallback: gateway/ingress rate limit for public endpoints; app-level guard required for auth-sensitive routes. Keep Redis/Valkey store opt-in and explicit.                                                                  |

### Fallback selection rules

- Prefer official Nest module when it covers the needed surface and is Nest-12 compatible.
- A fallback must be explicit (named adapter/profile), tested, and removable.
- Fallbacks may not weaken security defaults (CSRF, authz checks, secret handling, validation).
- Any module/API not verified by docs+metadata remains `unverified` until checked.

## Replica-client assumptions (P0-07c)

Verified: 2026-12-16 (TypeORM docs + ioredis README + npm package metadata).
No replica client/wrapper is implemented in `xnest-kit` yet; this section records
assumptions and risks for future integration.

### Postgres (TypeORM replication)

- **Verified driver/packages:** `pg@8.23.1` (npm). TypeORM `DataSourceOptions` supports `replication` with `master` and `slaves` (or replica sets per driver docs); reads may go to replicas, writes go to master.
- **Assumptions:** application uses a single `DataSource`; write paths run against master; read-scaling is opt-in per query/operation (`replication` mode / query runner choice) and never implicit for read-after-write flows.
- **Risks / controls:**
  - **Replication lag:** stale reads after writes. Control: route read-after-write/critical reads to master; document consistency expectations per endpoint/use case.
  - **Failover:** master promotion requires connection recovery and topology awareness. Control: set connect/query timeouts, retry only idempotent reads, surface health-check failures; validate driver behavior during failover before claiming support.
  - **Connection pools:** master and each replica have separate pools. Control: size pools per node (`poolSize`/driver options) to avoid exhausting Postgres `max_connections`.
  - **Transactions/migrations:** transactions and schema migrations must run on master. Control: never run migrations against replicas; keep migration/locking paths explicit.
  - **Observability:** replica routing bugs are silent. Control: log/trace target (master/replica) in debug mode and add integration tests for routing decisions.

### Valkey / Redis-compatible cache/queue clients

- **Verified packages:** `ioredis@6.2.0` supports Sentinel (`sentinels`, `name`, optional `role`/`preferredSlaves`, Sentinel TLS options) and Cluster (startup nodes + discovery, retry strategy). `@valkey/valkey-glide@2.7.0` exists as a Valkey client option (not evaluated in this package yet).
- **Assumptions:** Valkey is treated as Redis-protocol compatible for cache/pubsub/queue use cases; topology (standalone, Sentinel, Cluster) is selected by explicit config. No automatic topology guessing.
- **Risks / controls:**
  - **Read-after-write lag:** replica reads can be stale. Control: default writes/critical reads to primary; allow replica reads only for explicitly safe cache/get paths.
  - **Sentinel failover:** clients must follow master changes. Control: configure Sentinel nodes + master name, reconnect strategy, and command timeouts; test failover before production.
  - **Cluster redirects/slot moves:** commands may require redirection during resharding/failover. Control: use cluster-aware client mode; avoid multi-key commands across slots unless hash tags are designed.
  - **TLS/auth drift:** Sentinel and data nodes can have different TLS/auth settings. Control: separate `sentinelTLS`/TLS/password config; never log secrets.
  - **Operational mismatch:** Valkey/Redis version or module differences can break assumptions. Control: pin supported versions in future matrix rows; run smoke/integration checks against the chosen topology.

### Decision

- Do not claim replica support until integration tests cover routing, failover, and read-after-write behavior.
- Default to single primary (Postgres primary, Valkey/Redis primary) for correctness-sensitive paths.

## Replica-client assumptions (P0-07c)

Verified: 2026-12-16 (TypeORM docs + ioredis README + npm package metadata).
No replica client/wrapper is implemented in `xnest-kit` yet; this section records
assumptions and risks for future integration.

### Postgres (TypeORM replication)

- **Verified driver/packages:** `pg@8.23.1` (npm). TypeORM `DataSourceOptions` supports `replication` with `master` and `slaves` (or replica sets per driver docs); reads may go to replicas, writes go to master.
- **Assumptions:** application uses a single `DataSource`; write paths run against master; read-scaling is opt-in per query/operation (`replication` mode / query runner choice) and never implicit for read-after-write flows.
- **Risks / controls:**
  - **Replication lag:** stale reads after writes. Control: route read-after-write/critical reads to master; document consistency expectations per endpoint/use case.
  - **Failover:** master promotion requires connection recovery and topology awareness. Control: set connect/query timeouts, retry only idempotent reads, surface health-check failures; validate driver behavior during failover before claiming support.
  - **Connection pools:** master and each replica have separate pools. Control: size pools per node (`poolSize`/driver options) to avoid exhausting Postgres `max_connections`.
  - **Transactions/migrations:** transactions and schema migrations must run on master. Control: never run migrations against replicas; keep migration/locking paths explicit.
  - **Observability:** replica routing bugs are silent. Control: log/trace target (master/replica) in debug mode and add integration tests for routing decisions.

### Valkey / Redis-compatible cache/queue clients

- **Verified packages:** `ioredis@6.2.0` supports Sentinel (`sentinels`, `name`, optional `role`/`preferredSlaves`, Sentinel TLS options) and Cluster (startup nodes + discovery, retry strategy). `@valkey/valkey-glide@2.7.0` exists as a Valkey client option (not evaluated in this package yet).
- **Assumptions:** Valkey is treated as Redis-protocol compatible for cache/pubsub/queue use cases; topology (standalone, Sentinel, Cluster) is selected by explicit config. No automatic topology guessing.
- **Risks / controls:**
  - **Read-after-write lag:** replica reads can be stale. Control: default writes/critical reads to primary; allow replica reads only for explicitly safe cache/get paths.
  - **Sentinel failover:** clients must follow master changes. Control: configure Sentinel nodes + master name, reconnect strategy, and command timeouts; test failover before production.
  - **Cluster redirects/slot moves:** commands may require redirection during resharding/failover. Control: use cluster-aware client mode; avoid multi-key commands across slots unless hash tags are designed.
  - **TLS/auth drift:** Sentinel and data nodes can have different TLS/auth settings. Control: separate `sentinelTLS`/TLS/password config; never log secrets.
  - **Operational mismatch:** Valkey/Redis version or module differences can break assumptions. Control: pin supported versions in future matrix rows; run smoke/integration checks against the chosen topology.

### Decision

- Do not claim replica support until integration tests cover routing, failover, and read-after-write behavior.
- Default to single primary (Postgres primary, Valkey/Redis primary) for correctness-sensitive paths.
