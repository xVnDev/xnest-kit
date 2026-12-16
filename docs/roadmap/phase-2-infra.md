# Phase 2 - Production Infrastructure (Replica Topology)

**Project:** `xnest-kit` | **Phase:** P2 — Production Infrastructure (Replica Topology) | **Base branch:** `main` | **Status:** ⬜ Planned

> Source of truth: [`docs/roadmap.md`](../roadmap.md). Umbrella IDs `P2-01` … `P2-08` stay in the roadmap; this file lists the final atomic split (`P2-01a` … `P2-08b`).
> **Format**: `P<phase>-<umbrella><letter>` — one atomic task = one commit; sibling atomic tasks share one branch (branch per umbrella task). Every atomic task uses the 7-field format: `Description`, `CLI(s)`, `Package(s)`, `File(s)/Folder(s)`, `Branch`, `Commit`, `Testing`.
> **Ordering notes**: (a) `P2-01` and `P2-02` land before `P2-03` because queue can share Valkey and examples need DB/cache primitives. (b) `P2-04`/`P2-05`/`P2-06`/`P2-07` are thin wrappers/modules and can follow after config/compat decisions. (c) `P2-08` composes the full infra example last.

## NestJS 12 / xnest-kit lens for this phase

- NestJS-first modules (`forRoot/forRootAsync`), explicit DI tokens, optional peer dependencies.
- Replica topology is explicit: primary/write and replica/read behavior documented and test-covered.
- No secrets/PII in configs or logs; TLS/password options are typed but values come from env.
- Integration wrappers stay thin over official NestJS packages confirmed in P0-07.
- Vitest uses `vi.fn()` for client/driver mocks; e2e/integration smoke uses Testcontainers later (Phase 6) and local docker in example.

## Step Summary

Deliver production-ready infrastructure modules for Postgres/TypeORM, Valkey cache, BullMQ queue, i18n, mail, storage, and OpenTelemetry observe, plus an example showing replica-capable configuration.

## Atomic Tasks

### `P2-01a` — Add TypeORM replica options and mapping
- **Description**: Define options for primary + read replicas and map them to TypeORM replication config with validation. Atomic checks: (a) primary required, (b) replicas optional but validated, (c) no credentials hardcoded.
- **CLI(s)**: `npm test -- typeorm`
- **Package(s)**: `@nestjs/typeorm` (peer), `typeorm` (peer), `pg` (peer)
- **File(s)/Folder(s)**:
  - **Added**: `src/typeorm/typeorm.options.ts`, `src/typeorm/replica.options.ts`, `src/typeorm/typeorm.options.spec.ts`
  - **Modified**: `src/typeorm/index.ts`, `package.json`, `docs/compatibility-matrix.md`
  - **Deleted**: None
- **Branch**: `feat/phase-2-typeorm-replica` (shared with `P2-01b` … `P2-01c`)
- **Commit**: `feat(typeorm): add replica options and config mapping`
- **Testing**: `npm test -- typeorm`.

### `P2-01b` — Add XNestTypeOrmModule forRoot/forRootAsync
- **Description**: Implement module wiring for primary/replica config, naming strategy/entity/migration helper options, and DI tokens. Atomic checks: (a) forRoot/forRootAsync compile, (b) replication config passed through, (c) module exports minimal.
- **CLI(s)**: `npm test -- typeorm`
- **Package(s)**: `@nestjs/typeorm`, `typeorm`
- **File(s)/Folder(s)**:
  - **Added**: `src/typeorm/typeorm.module.ts`, `src/typeorm/typeorm.module.spec.ts`
  - **Modified**: `src/typeorm/index.ts`, `src/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-2-typeorm-replica` (shared)
- **Commit**: `feat(typeorm): add module wiring for primary replica topology`
- **Testing**: `npm test -- typeorm`; `npm run build`.

### `P2-01c` — Add health helper and read/write guidance
- **Description**: Add health indicator/helper for primary/replica checks and document transaction-aware read/write routing guidance. Atomic checks: (a) health helper handles missing replica config, (b) docs warn writes must use primary/transactions, (c) no runtime query interception magic.
- **CLI(s)**: `npm test -- typeorm`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/typeorm/health.ts`, `src/typeorm/health.spec.ts`
  - **Modified**: `src/typeorm/index.ts`, `README.md`
  - **Deleted**: None
- **Branch**: `feat/phase-2-typeorm-replica` (shared)
- **Commit**: `feat(typeorm): add health helper and replica routing guidance`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P2-02a` — Add Valkey client options and connection provider
- **Description**: Define primary/replica connection options and a shared ioredis/Valkey connection provider/token. Atomic checks: (a) TLS/password/db options typed, (b) provider can be reused, (c) no connection in import-time side effects.
- **CLI(s)**: `npm test -- cache`
- **Package(s)**: `ioredis`
- **File(s)/Folder(s)**:
  - **Added**: `src/cache/cache.options.ts`, `src/cache/cache.constants.ts`, `src/cache/cache.options.spec.ts`
  - **Modified**: `src/cache/index.ts`, `package.json`, `docs/compatibility-matrix.md`
  - **Deleted**: None
- **Branch**: `feat/phase-2-cache-valkey-replica` (shared with `P2-02b` … `P2-02c`)
- **Commit**: `feat(cache): add valkey replica options and connection tokens`
- **Testing**: `npm test -- cache`.

### `P2-02b` — Add cache module and service
- **Description**: Implement cache module/service (`get/set/del/wrap`) with namespace/prefix/TTL and graceful shutdown hooks. Atomic checks: (a) key prefixing deterministic, (b) TTL defaults applied, (c) close/disconnect on shutdown.
- **CLI(s)**: `npm test -- cache`
- **Package(s)**: `cache-manager`, `@nestjs/cache-manager`, `keyv` (as selected)
- **File(s)/Folder(s)**:
  - **Added**: `src/cache/cache.module.ts`, `src/cache/cache.service.ts`, `src/cache/cache.module.spec.ts`
  - **Modified**: `src/cache/index.ts`, `src/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-2-cache-valkey-replica` (shared)
- **Commit**: `feat(cache): add valkey cache module and typed service`
- **Testing**: `npm test -- cache`; `npm run build`.

### `P2-02c` — Add read preference and integration tests/mocks
- **Description**: Add read preference option where supported and unit tests for option validation/prefix/TTL behavior using `vi.fn()` client mocks. Atomic checks: (a) unsupported read preference handled clearly, (b) no real Redis required for unit tests, (c) exports stable.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `src/cache/cache.module.ts`, `src/cache/cache.service.ts`, `src/cache/cache.module.spec.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-2-cache-valkey-replica` (shared)
- **Commit**: `test(cache): cover valkey options prefixing and shutdown behavior`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P2-03a` — Add BullMQ queue options and module
- **Description**: Implement queue options/module with shared Valkey connection, prefix, default job options, and registration helpers. Atomic checks: (a) shared connection supported, (b) defaults are safe, (c) no worker starts implicitly unless configured.
- **CLI(s)**: `npm test -- queue`
- **Package(s)**: `@nestjs/bullmq`, `bullmq`
- **File(s)/Folder(s)**:
  - **Added**: `src/queue/queue.options.ts`, `src/queue/queue.constants.ts`, `src/queue/queue.module.ts`, `src/queue/queue.module.spec.ts`
  - **Modified**: `src/queue/index.ts`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-2-queue-bullmq` (shared with `P2-03b`)
- **Commit**: `feat(queue): add bullmq module with shared valkey connection`
- **Testing**: `npm test -- queue`.

### `P2-03b` — Add queue defaults, shutdown, and registration helpers
- **Description**: Add default retry/backoff/removeOnComplete/removeOnFail settings, DLQ hook pattern, and graceful shutdown handling. Atomic checks: (a) defaults configurable, (b) shutdown closes workers/queues, (c) tests cover option mapping.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `src/queue/queue.module.ts`, `src/queue/queue.options.ts`, `src/queue/queue.module.spec.ts`, `src/queue/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-2-queue-bullmq` (shared)
- **Commit**: `feat(queue): add bullmq defaults shutdown and dlq hooks`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P2-04a` — Add i18n wrapper options and module
- **Description**: Implement thin `xnest-kit/i18n` wrapper over `@nestjs/i18n` with `forRoot/forRootAsync` passthrough defaults. Keep wrapper minimal and API-aligned with P0-07 findings. Atomic checks: (a) wrapper does not fork upstream API, (b) options typed, (c) optional peer dependency.
- **CLI(s)**: `npm test -- i18n`
- **Package(s)**: `@nestjs/i18n` (peer/optional as confirmed)
- **File(s)/Folder(s)**:
  - **Added**: `src/i18n/i18n.options.ts`, `src/i18n/i18n.module.ts`, `src/i18n/i18n.module.spec.ts`
  - **Modified**: `src/i18n/index.ts`, `package.json`, `docs/compatibility-matrix.md`
  - **Deleted**: None
- **Branch**: `feat/phase-2-i18n` (shared with `P2-04b`)
- **Commit**: `feat(i18n): add thin wrapper module for nestjs i18n`
- **Testing**: `npm test -- i18n`.

### `P2-04b` — Add i18n helper presets and example wiring
- **Description**: Add typed translation helper/constants pattern and resolver presets (header/accept-language/query) plus example wiring. Atomic checks: (a) presets are opt-in, (b) example resolves locale, (c) no hardcoded locale business rules.
- **CLI(s)**: `npm run test:e2e --workspace=examples/nest12-app`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/i18n/i18n.helpers.ts`
  - **Modified**: `src/i18n/index.ts`, `examples/nest12-app/src/app.module.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-2-i18n` (shared)
- **Commit**: `feat(i18n): add helper presets and example wiring`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P2-05a` — Add mail wrapper options and module
- **Description**: Implement thin `xnest-kit/mail` wrapper over `@nestjs/mail` (as confirmed in P0-07) with typed transport/default options and forRoot/forRootAsync. Atomic checks: (a) no transport secrets in code, (b) wrapper minimal, (c) optional peer dep.
- **CLI(s)**: `npm test -- mail`
- **Package(s)**: `@nestjs/mail` (peer/optional as confirmed), `nodemailer`, `@types/nodemailer` (if needed)
- **File(s)/Folder(s)**:
  - **Added**: `src/mail/mail.options.ts`, `src/mail/mail.module.ts`, `src/mail/mail.module.spec.ts`
  - **Modified**: `src/mail/index.ts`, `package.json`, `docs/compatibility-matrix.md`
  - **Deleted**: None
- **Branch**: `feat/phase-2-mail` (shared with `P2-05b`)
- **Commit**: `feat(mail): add thin wrapper module for nestjs mail`
- **Testing**: `npm test -- mail`.

### `P2-05b` — Add mail service and safe logging hooks
- **Description**: Add `MailService` send API with template hook and safe metadata logging/redaction. Atomic checks: (a) no email bodies/secrets logged by default, (b) send flow mock-tested, (c) template hook optional.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/mail/mail.service.ts`, `src/mail/mail.service.spec.ts`
  - **Modified**: `src/mail/index.ts`, `src/mail/mail.module.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-2-mail` (shared)
- **Commit**: `feat(mail): add mail service with safe logging hooks`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P2-06a` — Add storage wrapper options and module
- **Description**: Implement thin/simple `xnest-kit/storage` wrapper over `@nestjs/storage` (as confirmed in P0-07) with forRoot/forRootAsync. Atomic checks: (a) minimal option surface, (b) optional peer dep, (c) no provider lock-in beyond adapter.
- **CLI(s)**: `npm test -- storage`
- **Package(s)**: `@nestjs/storage` (peer/optional as confirmed)
- **File(s)/Folder(s)**:
  - **Added**: `src/storage/storage.options.ts`, `src/storage/storage.module.ts`, `src/storage/storage.module.spec.ts`
  - **Modified**: `src/storage/index.ts`, `package.json`, `docs/compatibility-matrix.md`
  - **Deleted**: None
- **Branch**: `feat/phase-2-storage` (shared with `P2-06b`)
- **Commit**: `feat(storage): add thin wrapper module for nestjs storage`
- **Testing**: `npm test -- storage`.

### `P2-06b` — Add storage service and normalized errors
- **Description**: Add simple service API (`put/get/delete/signedUrl`) with normalized unsupported-operation errors. Atomic checks: (a) unsupported operations throw typed/clear errors, (b) driver calls mocked with `vi.fn()`, (c) no secrets logged.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/storage/storage.service.ts`, `src/storage/storage.service.spec.ts`
  - **Modified**: `src/storage/index.ts`, `src/storage/storage.module.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-2-storage` (shared)
- **Commit**: `feat(storage): add storage service with normalized errors`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P2-07a` — Add OpenTelemetry options and bootstrap helper
- **Description**: Define observe options and implement OTel bootstrap/init helper and module wiring with disabled/no-op mode. Atomic checks: (a) disabled mode has no side effects, (b) service name/exporter/sampling typed, (c) optional peers.
- **CLI(s)**: `npm test -- observe`
- **Package(s)**: `@opentelemetry/sdk-node`, `@opentelemetry/api`, `@opentelemetry/auto-instrumentations-node` (optional peers)
- **File(s)/Folder(s)**:
  - **Added**: `src/observe/observe.options.ts`, `src/observe/observe.module.ts`, `src/observe/observe.module.spec.ts`
  - **Modified**: `src/observe/index.ts`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-2-observe-otel` (shared with `P2-07b`)
- **Commit**: `feat(observe): add opentelemetry module and bootstrap helper`
- **Testing**: `npm test -- observe`.

### `P2-07b` — Add trace decorator and correlation helpers
- **Description**: Add `@Trace()` decorator/util and request-id/trace-id correlation helper with tests. Atomic checks: (a) manual spans can be created, (b) no-op when disabled, (c) correlation helper doesn't leak PII.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test`
- **Package(s)**: `@opentelemetry/api`
- **File(s)/Folder(s)**:
  - **Added**: `src/observe/trace.decorator.ts`, `src/observe/trace.decorator.spec.ts`
  - **Modified**: `src/observe/index.ts`, `src/observe/observe.module.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-2-observe-otel` (shared)
- **Commit**: `feat(observe): add trace decorator and correlation helpers`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P2-08a` — Add infra example docker compose and env
- **Description**: Add docker-compose and env example for Postgres primary/replica profile and Valkey. Atomic checks: (a) no real secrets, (b) replica topology represented, (c) local ports documented.
- **CLI(s)**: `docker compose -f examples/nest12-app/docker-compose.yml config`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `examples/nest12-app/docker-compose.yml`, `examples/nest12-app/.env.example`
  - **Modified**: None
  - **Deleted**: None
- **Branch**: `feat/phase-2-infra-example` (shared with `P2-08b`)
- **Commit**: `chore(example): add docker compose and replica env for infra modules`
- **Testing**: `docker compose -f examples/nest12-app/docker-compose.yml config`.

### `P2-08b` — Wire infra modules into example app
- **Description**: Wire typeorm/cache/queue/i18n/mail/storage/observe modules into the example app and add minimal smoke endpoints/jobs. Atomic checks: (a) app boots with infra config, (b) smoke endpoints/jobs guarded, (c) README updated.
- **CLI(s)**: `npm run build && npm run test:e2e --workspace=examples/nest12-app`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `examples/nest12-app/src/infra/infra.module.ts`
  - **Modified**: `examples/nest12-app/src/app.module.ts`, `examples/nest12-app/src/main.ts`, `README.md`
  - **Deleted**: None
- **Branch**: `feat/phase-2-infra-example` (shared)
- **Commit**: `feat(example): wire production infra modules into nestjs example`
- **Testing**: `npm run build && npm run test:e2e --workspace=examples/nest12-app`.

## Phase Gate (end of phase)

- [ ] Full unit tests + coverage pass: `npm run lint && npm run typecheck && npm test && npm run build`.
- [ ] Postgres module supports primary + read replicas; Valkey cache supports replica topology.
- [ ] Queue/i18n/mail/storage/observe modules export stable subpath APIs and pass tests.
- [ ] Example app demonstrates infra wiring with docker-compose and env example.
- [ ] No secrets/PII in configs, tests, logs, or docs.
- [ ] Each atomic commit pushed on its umbrella branch; PRs merged into `main` in this exact order:
  `P2-01a` → `P2-01b` → `P2-01c` → `P2-02a` → `P2-02b` → `P2-02c` → `P2-03a` → `P2-03b` → `P2-04a` → `P2-04b` → `P2-05a` → `P2-05b` → `P2-06a` → `P2-06b` → `P2-07a` → `P2-07b` → `P2-08a` → `P2-08b`.
- [ ] Status for umbrella IDs `P2-01` … `P2-08` set to `✅ Done` in [`docs/roadmap.md`](../roadmap.md) (atomic IDs tracked here).
