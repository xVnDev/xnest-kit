# Phase 6 - Hardening, Docs, 12.0.0 Stable

**Project:** `xnest-kit` | **Phase:** P6 — Hardening, Docs, 12.0.0 Stable | **Base branch:** `main` | **Status:** ⬜ Planned

> Source of truth: [`docs/roadmap.md`](../roadmap.md). Umbrella IDs `P6-01` … `P6-03` stay in the roadmap; this file lists the final atomic split (`P6-01a` … `P6-03c`).
> **Format**: `P<phase>-<umbrella><letter>` — one atomic task = one commit; sibling atomic tasks share one branch (branch per umbrella task). Every atomic task uses the 7-field format: `Description`, `CLI(s)`, `Package(s)`, `File(s)/Folder(s)`, `Branch`, `Commit`, `Testing`.
> **Ordering notes**: (a) `P6-01` hardens behavior with e2e coverage before release. (b) `P6-02` finalizes benchmark gates after feature-complete surface exists. (c) `P6-03` publishes docs/release only after tests and bench gates are green.

## NestJS 12 / xnest-kit lens for this phase

- E2E tests validate real NestJS 12 bootstrap/module behavior (Express default, Fastify smoke).
- Testcontainers are used for integration dependencies; no production secrets/PII.
- Benchmark gates must be stable (smoke profile in CI, thresholds documented).
- Docs/release artifacts must reflect actual package exports and NestJS 12 compatibility.
- Vitest/supertest/Testcontainers tests may use `vi.fn()` only for isolated unit helpers; e2e uses real app wiring.

## Step Summary

Harden quality with E2E/integration matrix coverage, enforce benchmark regression checks, and publish stable `12.x` documentation/migration/release artifacts.

## Atomic Tasks

### `P6-01a` — Add e2e test harness and bootstrap contract tests
- **Description**: Add E2E harness/helpers for NestJS 12 app bootstrap and contract tests for config/csrf/swagger/headers/rate-limit setup. Atomic checks: (a) harness boots app cleanly, (b) core bootstrap contracts asserted, (c) no secrets.
- **CLI(s)**: `npm run test:e2e`
- **Package(s)**: `supertest`
- **File(s)/Folder(s)**:
  - **Added**: `test/helpers/*`, `test/e2e/bootstrap.e2e-spec.ts`
  - **Modified**: `package.json`, `vitest.config.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-6-e2e-hardening` (shared with `P6-01b` … `P6-01c`)
- **Commit**: `test(e2e): add nestjs 12 bootstrap harness and contract tests`
- **Testing**: `npm run test:e2e`.

### `P6-01b` — Add Testcontainers integration tests for infra modules
- **Description**: Add Postgres/Valkey Testcontainers setup and integration tests for typeorm+cache+queue flows. Atomic checks: (a) containers start/stop reliably, (b) replica/read-write scenarios covered where feasible, (c) tests skip/mark appropriately when Docker unavailable in local dev docs.
- **CLI(s)**: `npm run test:e2e`
- **Package(s)**: `@testcontainers/postgresql`, `@testcontainers/redis` (or generic testcontainers)
- **File(s)/Folder(s)**:
  - **Added**: `test/e2e/typeorm-cache-queue.e2e-spec.ts`
  - **Modified**: `test/helpers/*`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-6-e2e-hardening` (shared)
- **Commit**: `test(e2e): add testcontainers coverage for typeorm cache and queue`
- **Testing**: `npm run test:e2e`.

### `P6-01c` — Add Express/Fastify matrix smoke and CI e2e job
- **Description**: Add Express/Fastify matrix smoke tests for core modules and wire e2e suite into CI with stable timeouts/caching. Atomic checks: (a) Express default passes, (b) Fastify smoke passes, (c) CI job runs e2e.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run test:e2e`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `test/e2e/express-fastify.matrix.spec.ts`
  - **Modified**: `.github/workflows/ci.yml`, `package.json`, `vitest.config.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-6-e2e-hardening` (shared)
- **Commit**: `ci(e2e): add express fastify matrix smoke coverage`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run test:e2e`.

### `P6-02a` — Define benchmark metrics and thresholds
- **Description**: Define benchmark metrics and regression thresholds (bootstrap, req/sec, p95 latency) and stabilize scenario settings. Atomic checks: (a) thresholds documented, (b) warmup/iterations fixed, (c) smoke profile non-flaky.
- **CLI(s)**: `npm run bench:smoke`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `docs/benchmarks.md`
  - **Modified**: `scripts/bench/bootstrap.bench.ts`, `scripts/bench/http-overhead.bench.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-6-bench-regression` (shared with `P6-02b` … `P6-02c`)
- **Commit**: `chore(bench): define benchmark metrics and stable thresholds`
- **Testing**: `npm run bench:smoke`.

### `P6-02b` — Add compare output and CI regression gate
- **Description**: Implement/finish compare output (table + pass/fail + delta %) and add CI gate for benchmark smoke/compare with an appropriate profile. Atomic checks: (a) compare exits non-zero on regression, (b) output readable, (c) CI uses smoke profile.
- **CLI(s)**: `npm run bench:smoke && npm run bench:compare`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `scripts/bench/compare.ts`, `.github/workflows/ci.yml`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-6-bench-regression` (shared)
- **Commit**: `ci(bench): enforce benchmark compare regression gate`
- **Testing**: `npm run bench:smoke && npm run bench:compare`.

### `P6-02c` — Capture release baseline and refresh process
- **Description**: Capture initial baseline for the `12.0.0` release candidate and document baseline refresh for intentional changes. Atomic checks: (a) `bench/baseline.json` updated, (b) refresh process documented, (c) no flaky threshold tightening.
- **CLI(s)**: `npm run bench && npm run bench:compare`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `bench/baseline.json`, `docs/benchmarks.md`, `README.md`
  - **Deleted**: None
- **Branch**: `feat/phase-6-bench-regression` (shared)
- **Commit**: `chore(bench): capture 12.x baseline and document refresh flow`
- **Testing**: `npm run bench:smoke && npm run bench:compare`.

### `P6-03a` — Write quickstart and per-module docs
- **Description**: Write quickstart ("NestJS 12 project in 10 minutes") and per-module docs covering options, defaults, examples, and peer deps. Atomic checks: (a) docs match actual exports, (b) optional peer deps clearly labeled, (c) no secrets.
- **CLI(s)**: `npm run format:check`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `docs/quickstart.md`, `docs/modules/config.md`, `docs/modules/logger.md`, `docs/modules/swagger.md`, `docs/modules/csrf.md`, `docs/modules/typeorm.md`, `docs/modules/cache.md`, `docs/modules/queue.md`, `docs/modules/auth.md`
  - **Modified**: `README.md`
  - **Deleted**: None
- **Branch**: `feat/phase-6-stable-release` (shared with `P6-03b` … `P6-03c`)
- **Commit**: `docs(release): add quickstart and per-module documentation`
- **Testing**: `npm run format:check`.

### `P6-03b` — Write migration and release checklist
- **Description**: Write migration guide `0.0.6 -> 12.x.y`, versioning policy summary, and release checklist. Atomic checks: (a) migration path explicit, (b) dist-tag rules included, (c) checklist includes tests/bench/changelog/tags/publish.
- **CLI(s)**: `npm run format:check`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `docs/migration.md`, `docs/release-checklist.md` (if not created in P0-08)
  - **Modified**: `README.md`, `CHANGELOG.md`, `docs/release-versioning.md`
  - **Deleted**: None
- **Branch**: `feat/phase-6-stable-release` (shared)
- **Commit**: `docs(release): add migration guide and release checklist`
- **Testing**: `npm run format:check`.

### `P6-03c` — Verify package and publish stable 12.x
- **Description**: Verify package metadata/exports/README install examples, then publish stable `12.0.0` (or next stable `12.x.y`) and confirm dist-tags. Atomic checks: (a) `npm pack --dry-run` clean, (b) changelog updated, (c) dist-tags confirmed.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build && npm pack --dry-run`, `npm publish --access public`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `package.json`, `CHANGELOG.md`, `README.md`
  - **Deleted**: None
- **Branch**: `feat/phase-6-stable-release` (shared)
- **Commit**: `chore(release): publish stable 12.x package line`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build && npm pack --dry-run`.

## Phase Gate (end of phase)

- [ ] Full unit/e2e tests pass: `npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e`.
- [ ] E2E matrix passes for supported runtime profiles (Express default, Fastify smoke).
- [ ] Benchmark regression gate is active and baseline captured.
- [ ] Docs cover quickstart + per-module usage + migration from `0.0.6`.
- [ ] Stable `12.0.0` (or next stable `12.x.y`) published with correct dist-tags.
- [ ] No secrets/PII in code, logs, tests, or docs.
- [ ] Each atomic commit pushed on its umbrella branch; PRs merged into `main` in this exact order:
  `P6-01a` → `P6-01b` → `P6-01c` → `P6-02a` → `P6-02b` → `P6-02c` → `P6-03a` → `P6-03b` → `P6-03c`.
- [ ] Status for umbrella IDs `P6-01` … `P6-03` set to `✅ Done` in [`docs/roadmap.md`](../roadmap.md) (atomic IDs tracked here).
