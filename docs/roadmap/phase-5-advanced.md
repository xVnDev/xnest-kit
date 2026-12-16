# Phase 5 - Advanced Services & Integrations

**Project:** `xnest-kit` | **Phase:** P5 — Advanced Services & Integrations | **Base branch:** `main` | **Status:** ⬜ Planned

> Source of truth: [`docs/roadmap.md`](../roadmap.md). Umbrella IDs `P5-01` … `P5-04` stay in the roadmap; this file lists the final atomic split (`P5-01a` … `P5-04c`).
> **Format**: `P<phase>-<umbrella><letter>` — one atomic task = one commit; sibling atomic tasks share one branch (branch per umbrella task). Every atomic task uses the 7-field format: `Description`, `CLI(s)`, `Package(s)`, `File(s)/Folder(s)`, `Branch`, `Commit`, `Testing`.
> **Ordering notes**: (a) `P5-01` depends on P2 queue/mail and P3 templates. (b) `P5-02` and `P5-03` can proceed after P3 common utilities exist. (c) `P5-04` provides reliability primitives that can be reused by P5-01/P5-03 but should keep interfaces stable.

## NestJS 12 / xnest-kit lens for this phase

- Advanced modules remain opt-in and use optional peer dependencies for heavy SDKs.
- Queue-backed mail must be idempotent, retry-safe, and avoid logging PII/secrets.
- Excel/payment/webhook flows must validate inputs and handle untrusted external data safely.
- Reliability utilities (idempotency, locks, HTTP client) use explicit typed contracts.
- Vitest uses `vi.fn()` for providers/queues/HTTP/storage mocks; no real external calls.

## Step Summary

Add advanced integrations: queue-backed mail delivery, Excel import/export, payment abstraction/webhook handling, and reusable reliability utilities.

## Atomic Tasks

### `P5-01a` — Add mail queue job types and producer
- **Description**: Define mail job payload schema/types (template key, locale, to, data, idempotency key) and implement producer service (`enqueue`/`sendLater`). Atomic checks: (a) payload validated/typed, (b) idempotency key supported, (c) no PII logged.
- **CLI(s)**: `npm test -- mail-queue`
- **Package(s)**: None (uses `xnest-kit/queue` + `xnest-kit/mail`)
- **File(s)/Folder(s)**:
  - **Added**: `src/mail/queue/mail-job.types.ts`, `src/mail/queue/mail.producer.ts`, `src/mail/queue/mail-queue.constants.ts`, `src/mail/queue/mail.producer.spec.ts`
  - **Modified**: `src/mail/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-5-mail-queue` (shared with `P5-01b` … `P5-01c`)
- **Commit**: `feat(mail): add queue-backed mail producer and job types`
- **Testing**: `npm test -- mail-queue`.

### `P5-01b` — Add mail queue processor and module
- **Description**: Implement BullMQ processor/worker to render templates and send mail through `MailService`, with retry/backoff/DLQ config hooks. Atomic checks: (a) worker uses shared queue config, (b) failures logged safely, (c) render/send mocked in tests.
- **CLI(s)**: `npm test -- mail-queue`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/mail/queue/mail.processor.ts`, `src/mail/queue/mail-queue.module.ts`, `src/mail/queue/mail.processor.spec.ts`
  - **Modified**: `src/mail/mail.module.ts`, `src/mail/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-5-mail-queue` (shared)
- **Commit**: `feat(mail): add bullmq mail processor and queue module`
- **Testing**: `npm test -- mail-queue`.

### `P5-01c` — Add idempotency, rate-limit hook, and exports
- **Description**: Add dedup/idempotency strategy for job IDs, rate-limit hook for provider protection, and stable exports. Atomic checks: (a) duplicate job IDs handled, (b) rate-limit hook optional, (c) queue/mail exports stable.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `src/mail/queue/mail.producer.ts`, `src/mail/queue/mail.processor.ts`, `src/mail/index.ts`, `src/queue/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-5-mail-queue` (shared)
- **Commit**: `feat(mail): add mail queue idempotency and rate-limit hooks`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P5-02a` — Add Excel options and streaming export
- **Description**: Define Excel import/export options and column mapping types; implement streaming export to buffer/stream. Atomic checks: (a) column mapping typed, (b) export handles large row sets, (c) no temp secrets.
- **CLI(s)**: `npm test -- excel`
- **Package(s)**: `exceljs`
- **File(s)/Folder(s)**:
  - **Added**: `src/integrations/excel/excel.types.ts`, `src/integrations/excel/excel.service.ts`, `src/integrations/excel/excel.service.spec.ts`
  - **Modified**: `src/integrations/index.ts`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-5-excel` (shared with `P5-02b` … `P5-02c`)
- **Commit**: `feat(integrations): add excel export service with streaming support`
- **Testing**: `npm test -- excel`.

### `P5-02b` — Add streaming import and row-level Zod validation
- **Description**: Implement streaming import with row iteration, row-level Zod schema validation, and error collection/reporting. Atomic checks: (a) invalid rows reported with row numbers, (b) valid rows returned/streamed, (c) validation uses existing Zod helpers.
- **CLI(s)**: `npm test -- excel`
- **Package(s)**: `exceljs`, `zod`
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `src/integrations/excel/excel.service.ts`, `src/integrations/excel/excel.service.spec.ts`, `src/integrations/excel/excel.types.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-5-excel` (shared)
- **Commit**: `feat(integrations): add excel import with row-level zod validation`
- **Testing**: `npm test -- excel`.

### `P5-02c` — Add limits, module wiring, and exports
- **Description**: Add limits/guards (max rows/file size/timeouts), optional background-job integration hook, and module exports. Atomic checks: (a) limits configurable with safe defaults, (b) oversized input rejected clearly, (c) module optional.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/integrations/excel/excel.module.ts`, `src/integrations/excel/index.ts`
  - **Modified**: `src/integrations/index.ts`, `src/integrations/excel/excel.service.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-5-excel` (shared)
- **Commit**: `feat(integrations): add excel module limits and exports`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P5-03a` — Add payment contracts and provider interface
- **Description**: Define provider interfaces, normalized payment/webhook event types, and status enums. Atomic checks: (a) provider contract provider-agnostic, (b) webhook payload treated as untrusted, (c) no SDK dependency in contracts.
- **CLI(s)**: `npm test -- payment`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/integrations/payment/payment.types.ts`, `src/integrations/payment/webhook-verifier.ts`, `src/integrations/payment/payment.types.spec.ts`
  - **Modified**: `src/integrations/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-5-payment` (shared with `P5-03b` … `P5-03c`)
- **Commit**: `feat(integrations): add payment provider contracts and webhook verifier`
- **Testing**: `npm test -- payment`.

### `P5-03b` — Add payment service and Stripe adapter skeleton
- **Description**: Implement `PaymentService` orchestration/provider registry and Stripe adapter skeleton behind optional peer dependency. Atomic checks: (a) provider routing deterministic, (b) missing provider errors clear, (c) Stripe SDK optional.
- **CLI(s)**: `npm test -- payment`
- **Package(s)**: `stripe` (optional peer)
- **File(s)/Folder(s)**:
  - **Added**: `src/integrations/payment/payment.service.ts`, `src/integrations/payment/providers/stripe.provider.ts`, `src/integrations/payment/payment.service.spec.ts`
  - **Modified**: `src/integrations/payment/index.ts`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-5-payment` (shared)
- **Commit**: `feat(integrations): add payment service and stripe adapter skeleton`
- **Testing**: `npm test -- payment`.

### `P5-03c` — Add idempotent webhook processing and stubs
- **Description**: Add idempotent webhook/event processing helper and MoMo/ZaloPay adapter stubs/interfaces. Atomic checks: (a) duplicate webhook events are no-ops, (b) signature verification required before processing, (c) stubs have no hard SDK deps.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/integrations/payment/providers/momo.provider.ts`, `src/integrations/payment/providers/zalopay.provider.ts`, `src/integrations/payment/payment.module.ts`
  - **Modified**: `src/integrations/payment/payment.service.ts`, `src/integrations/payment/index.ts`, `src/integrations/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-5-payment` (shared)
- **Commit**: `feat(integrations): add idempotent payment webhooks and provider stubs`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P5-04a` — Add health indicators module
- **Description**: Implement health module with indicators for db/redis/queue/mail/storage where configured. Atomic checks: (a) indicators optional by configured dependency, (b) no secrets exposed in health output, (c) Terminus peer optional.
- **CLI(s)**: `npm test -- reliability`
- **Package(s)**: `@nestjs/terminus` (optional peer)
- **File(s)/Folder(s)**:
  - **Added**: `src/common/health/health.module.ts`, `src/common/health/indicators/*`, `src/common/health/health.module.spec.ts`
  - **Modified**: `src/common/index.ts`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-5-reliability` (shared with `P5-04b` … `P5-04c`)
- **Commit**: `feat(common): add health module and integration indicators`
- **Testing**: `npm test -- reliability`.

### `P5-04b` — Add idempotency and distributed lock services
- **Description**: Implement Redis-backed idempotency service and distributed lock service (`acquire/release/withLock`) using Valkey/Redis. Atomic checks: (a) replay returns stored result/status, (b) lock contention handled safely, (c) TTLs configurable.
- **CLI(s)**: `npm test -- reliability`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/common/idempotency/idempotency.service.ts`, `src/common/reliability/distributed-lock.service.ts`, `src/common/idempotency/idempotency.service.spec.ts`, `src/common/reliability/distributed-lock.service.spec.ts`
  - **Modified**: `src/common/reliability/index.ts`, `src/common/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-5-reliability` (shared)
- **Commit**: `feat(common): add idempotency and distributed lock services`
- **Testing**: `npm test -- reliability`.

### `P5-04c` — Add HTTP client wrapper and reliability exports
- **Description**: Implement HTTP client wrapper with timeout/retry/backoff/correlation-id propagation and optional OpenTelemetry hooks. Atomic checks: (a) retries bounded, (b) correlation id propagated, (c) errors normalized.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build`
- **Package(s)**: `axios` or `undici` wrapper deps as chosen
- **File(s)/Folder(s)**:
  - **Added**: `src/common/http/http-client.module.ts`, `src/common/http/http-client.service.ts`, `src/common/http/http-client.service.spec.ts`
  - **Modified**: `src/common/reliability/index.ts`, `src/common/index.ts`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-5-reliability` (shared)
- **Commit**: `feat(common): add resilient http client wrapper and exports`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

## Phase Gate (end of phase)

- [ ] Full unit tests + coverage pass: `npm run lint && npm run typecheck && npm test && npm run build`.
- [ ] Mail can be sent via queue with retry/DLQ/idempotency hooks.
- [ ] Excel import/export supports streaming and row-level validation.
- [ ] Payment abstraction supports webhook verification and idempotent event handling.
- [ ] Reliability utilities are reusable, optional, and tested.
- [ ] No secrets/PII in code, logs, tests, or docs.
- [ ] Each atomic commit pushed on its umbrella branch; PRs merged into `main` in this exact order:
  `P5-01a` → `P5-01b` → `P5-01c` → `P5-02a` → `P5-02b` → `P5-02c` → `P5-03a` → `P5-03b` → `P5-03c` → `P5-04a` → `P5-04b` → `P5-04c`.
- [ ] Status for umbrella IDs `P5-01` … `P5-04` set to `✅ Done` in [`docs/roadmap.md`](../roadmap.md) (atomic IDs tracked here).
