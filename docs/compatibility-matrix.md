# Compatibility matrix (NestJS 12)

Verified: 2026-12-16 (npm registry lookups from this repository); auth and
breached-password rows verified 2026-12-25.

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

Verified against NestJS docs (docs.nestjs.com, fetched 2026-12-16) and the
installed package typings for the config-only subpaths (2026-12-19) and auth
integration (2026-12-25). The official APIs are used directly; `xnest-kit` does
not re-implement them.

| Surface                            | Verified package line                                                                     | Official API shape                                                                                                              | `xnest-kit` status                                                                    |
| ---------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| CSRF protection (built-in)         | Nest core `>=12.1` (`12.7.2` verified)                                                    | `app.enableCsrfProtection(options?)`, called before `app.init()` / `app.listen()`                                               | Ready via `securityConfig(...).csrf`; never disable CSRF                              |
| OpenAPI / Swagger                  | `@nestjs/swagger@12.1.3`                                                                  | `DocumentBuilder` + `SwaggerModule.createDocument()` / `SwaggerModule.setup()`                                                  | Ready via `swaggerConfig`; the app owns document setup                                |
| Scalar API Reference (optional UI) | `@scalar/nestjs-api-reference@1.2.50`                                                     | `apiReference({ url })` mounted by the app                                                                                      | Optional via `swaggerConfig({ ui: 'scalar' })`; JSON stays available with `ui: false` |
| Internationalization               | `@nestjs/i18n@1.0.0` (peer `@nestjs/common/core ^12.1.0`)                                 | `I18nModule.forRoot({ loader, ... })` / `forRootAsync(...)`; `loader` is required and may be a class or instance                | Ready via `i18nConfig`; supplies `JsonI18nLoader` from env                            |
| Mail                               | `@nestjs/mail@1.0.0` (peer Nest 11/12)                                                    | `MailModule.forRoot({ transport, templates?, from? })` / `forRootAsync(...)`; transport classes must be top-level in async mode | Ready via `mailConfig`; env selects file / log / SMTP / Resend                        |
| Authentication                     | `@nestjs/authentication@1.0.0`                                                            | `AuthenticationModule.forRoot(...)` / `forRootAsync(...)` with guards and decorators                                            | Ready via `XNestAuthModule.forRoot(...)` / `authConfig`; options pass through         |
| Authorization                      | `@nestjs/authorization@1.0.0`                                                             | `AuthorizationModule.forRoot(...)` / `@Authorize(...)` guards                                                                   | Ready via `XNestAuthModule` `authorization` pass-through                              |
| HTTP client (supporting)           | `@nestjs/http-client@1.0.0`                                                               | `HttpClientModule.register({ name, baseUrl, timeout })` named clients with `@InjectHttpClient(name)`                            | Used by the auth breached-password check via a named client; optional peer            |
| File storage                       | `@nestjs/storage@1.0.0` (peer `@nestjs/common/core ^12.1.0`)                              | `StorageModule.forRoot({ default, disks })` / `forRootAsync(...)`                                                               | Ready via `storageConfig`; disks stay app-owned                                       |
| Config (supporting)                | `@nestjs/config@12.1.1`                                                                   | `registerAs()`, `ConfigModule.forRoot(...)`, `ConfigService.get(...)`                                                           | Ready; `registerAs` helpers live in `src/common/config.ts`                            |
| Cache (supporting)                 | `@nestjs/cache-manager@12.0.5`, `cache-manager@7.2.12`, `keyv@6.2.0`, `@keyv/redis@6.2.0` | `CacheModule.register(...)` / `registerAsync(...)`; `createKeyv()` / `createKeyvNonBlocking()` for Redis stores                 | Ready via `cacheConfig`; first Redis URL is primary, rest are non-blocking fallbacks  |
| Rate limiting (supporting)         | `@nestjs/throttler@6.8.0`                                                                 | `ThrottlerModule.forRoot(throttleConfig())` and `ThrottlerGuard` via `APP_GUARD`                                                | Ready via `throttleConfig`; wrapper module removed                                    |
| TypeORM                            | `@nestjs/typeorm@12.0.3`, `typeorm@1.1.4`, `pg`                                           | `TypeOrmModule.forRoot(...)` / `forRootAsync(...)`                                                                              | Ready via `typeormConfig`; `DATABASE_URLS` maps to native replication                 |
| Queues                             | `@nestjs/bullmq@12.0.2`, `bullmq@6.7.16`                                                  | `BullModule.forRoot(...)` / `forRootAsync(...)`, `registerQueue(...)` per queue                                                 | Ready via `queueConfig` for the shared root connection only                           |
| Observe                            | `@nestjs/observe@0.3.31`                                                                  | `createObserveModule()` then `ObserveModule.forRootAsync(...)`                                                                  | Ready via `observeConfig`; no wrapper module                                          |

### Fallback selection rules

- Prefer official Nest module when it covers the needed surface and is Nest-12 compatible.
- A fallback must be explicit (named adapter/profile), tested, and removable.
- Fallbacks may not weaken security defaults (CSRF, authz checks, secret handling, validation).
- Any module/API not verified by docs+metadata remains `unverified` until checked.

## Replica-client assumptions (P0-07c)

Verified: 2026-12-16 (TypeORM docs + ioredis README + npm package metadata),
updated 2026-12-19 for the config-only mappings shipped in 12.1.2 and
2026-12-25 for the auth toolkit shipped in 12.1.3. No replica
client is created by `xnest-kit`; configs only map env values to first-party
options and record the operational risks below.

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
