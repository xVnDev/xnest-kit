# Phase 0 - Foundation & Release Baseline

**Project:** `xnest-kit` | **Phase:** P0 — Foundation & Release Baseline | **Base branch:** `main` | **Status:** ⬜ Planned

> Source of truth: [`docs/roadmap.md`](../roadmap.md). Umbrella IDs `P0-01` … `P0-08` stay in the roadmap; this file lists the final atomic split (`P0-01a` … `P0-08c`).
> **Format**: `P<phase>-<umbrella><letter>` — one atomic task = one commit; sibling atomic tasks share one branch (branch per umbrella task). Every atomic task uses the 7-field format: `Description`, `CLI(s)`, `Package(s)`, `File(s)/Folder(s)`, `Branch`, `Commit`, `Testing`.
> **Ordering notes**: (a) `P0-01` establishes the package scaffold and workspaces; all later atomics assume the repo installs. (b) `P0-02` adds tooling before subpath/CI/bench work. (c) `P0-03` locks export shape before feature phases. (d) `P0-07` verifies NestJS 12 assumptions before implementation phases. (e) `P0-08` finalizes versioning after scaffold/CI exist.

## NestJS 12 / xnest-kit lens for this phase

- Single npm package `xnest-kit` with subpath exports; no monorepo package split.
- Target NestJS 12.x (exact version verified in `P0-07`), Node LTS, TypeScript strict, CJS + ESM + d.ts.
- Secure-by-default, opt-in modules, optional peer dependencies for heavy integrations.
- No business rules in config/tooling; no secrets or PII committed; env values validated.
- Tests use Vitest (`vi.fn()` mocks where needed); benchmark scripts are deterministic/smoke-safe.

## Step Summary

Bootstrap a publishable `xnest-kit` package, lock the subpath-export API skeleton, add CI/release/benchmark workflows, verify NestJS 12 compatibility assumptions, and align versioning to the `12.x.y` policy.

## Atomic Tasks

### `P0-01a` — Initialize package manifest and npm workspace scaffold
- **Description**: Create the publishable package manifest for `xnest-kit` with name, license, repository, engines, `type`, scripts placeholders, and npm workspaces for `examples/*`. This establishes the single-package layout and install boundary for all later atomics. Atomic checks: (a) `package.json` names `xnest-kit`, (b) workspaces include `examples/*`, (c) no secrets committed.
- **CLI(s)**: `npm init -y` (bootstrap only), `npm install`
- **Package(s)**: `typescript`, `@types/node`
- **File(s)/Folder(s)**:
  - **Added**: `package.json`, `package-lock.json`, `.gitignore`, `.npmignore`, `README.md`
  - **Modified**: None
  - **Deleted**: None
- **Branch**: `feat/phase-0-package-scaffold` (shared with `P0-01b` … `P0-01c`)
- **Commit**: `chore(repo): initialize xnest-kit package manifest and workspaces`
- **Testing**: `npm install`; `npm pack --dry-run` (after build exists) confirms package metadata shape.

### `P0-01b` — Create base folders and TypeScript strict config
- **Description**: Add the base repository layout (`src/`, `examples/`, `bench/`, `scripts/`, `test/`, `docs/`) and strict TypeScript configs for development and build output. Keep config minimal and framework-agnostic; no runtime behavior. Atomic checks: (a) `tsconfig.json` is strict, (b) `tsconfig.build.json` targets build output, (c) folder layout matches roadmap conventions.
- **CLI(s)**: `npm run typecheck` (after `P0-02` scripts exist)
- **Package(s)**: `typescript`
- **File(s)/Folder(s)**:
  - **Added**: `tsconfig.json`, `tsconfig.build.json`, `src/`, `examples/`, `bench/`, `scripts/`, `test/`, `docs/`
  - **Modified**: `.gitkeep` (remove/replace as needed)
  - **Deleted**: None
- **Branch**: `feat/phase-0-package-scaffold` (shared)
- **Commit**: `chore(repo): add base layout and strict typescript config`
- **Testing**: `npx tsc -p tsconfig.json --noEmit` once dependencies are installed.

### `P0-01c` — Add root export entry and bootstrap README
- **Description**: Create a minimal `src/index.ts` root export and README bootstrap section documenting package purpose and local commands. No feature modules yet; this is only the public entrypoint anchor for subpath work in `P0-03`. Atomic checks: (a) `src/index.ts` compiles, (b) README names `xnest-kit`, (c) no secrets/PII.
- **CLI(s)**: `npm run build` (after `P0-02`)
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/index.ts`
  - **Modified**: `README.md`
  - **Deleted**: None
- **Branch**: `feat/phase-0-package-scaffold` (shared)
- **Commit**: `chore(repo): add root export entry and bootstrap readme`
- **Testing**: `npm run build` and `node --input-type=commonjs -e "require('./dist/index.js')"` after build tooling lands.

### `P0-02a` — Add build configuration for CJS, ESM, and d.ts
- **Description**: Configure `tsup` (or equivalent) to emit CJS + ESM + type declarations for root and future subpath entries, with clean builds. Keep output deterministic and side-effect policy explicit. Atomic checks: (a) build emits `dist/` CJS/ESM/d.ts, (b) clean build enabled, (c) config supports multiple entries.
- **CLI(s)**: `npm install -D tsup`, `npm run build`
- **Package(s)**: `tsup` (or `unbuild`), `typescript`
- **File(s)/Folder(s)**:
  - **Added**: `tsup.config.ts`
  - **Modified**: `package.json`, `tsconfig.json`
  - **Deleted**: None
- **Branch**: `feat/phase-0-tooling` (shared with `P0-02b` … `P0-02d`)
- **Commit**: `chore(tooling): add tsup build config for cjs esm and dts`
- **Testing**: `npm run build`; inspect `dist/` contains CJS, ESM, and `.d.ts` outputs.

### `P0-02b` — Add ESLint and Prettier configuration
- **Description**: Add ESLint (TypeScript + Node basics) and Prettier config/ignore files for consistent formatting and static checks. Rules should not encode business behavior; they enforce style/safety only. Atomic checks: (a) lint command runs, (b) format check runs, (c) ignores cover dist/coverage/node_modules.
- **CLI(s)**: `npm install -D eslint prettier typescript-eslint`, `npm run lint`, `npm run format:check`
- **Package(s)**: `eslint`, `prettier`, `typescript-eslint`
- **File(s)/Folder(s)**:
  - **Added**: `eslint.config.mjs`, `.prettierrc`, `.prettierignore`
  - **Modified**: `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-0-tooling` (shared)
- **Commit**: `chore(tooling): add eslint and prettier configuration`
- **Testing**: `npm run lint && npm run format:check`.

### `P0-02c` — Add Vitest configuration and smoke unit test
- **Description**: Configure Vitest for Node environment, coverage, and include patterns; add a root export smoke test. Use `vi.fn()` only when mocking is needed (none required for the smoke). Atomic checks: (a) `npm test` passes, (b) coverage config present, (c) smoke test imports root entry.
- **CLI(s)**: `npm install -D vitest @vitest/coverage-v8`, `npm test`
- **Package(s)**: `vitest`, `@vitest/coverage-v8`
- **File(s)/Folder(s)**:
  - **Added**: `vitest.config.ts`, `src/index.spec.ts`
  - **Modified**: `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-0-tooling` (shared)
- **Commit**: `chore(tooling): add vitest config and root smoke test`
- **Testing**: `npm test`; `npm run typecheck`.

### `P0-02d` — Wire core package scripts
- **Description**: Add/normalize scripts for `build`, `lint`, `typecheck`, `test`, `format`, and `format:check` so local and CI commands are stable. No release/bench scripts yet except placeholders avoided. Atomic checks: (a) all core scripts exist, (b) scripts use local tool binaries, (c) script names match roadmap.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build && npm run format:check`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-0-tooling` (shared)
- **Commit**: `chore(tooling): wire core build lint typecheck and test scripts`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build && npm run format:check`.

### `P0-03a` — Define package export map and publish metadata
- **Description**: Define `exports` for root and planned subpaths (`config`, `core`, `logger`, `swagger`, `csrf`, `security-headers`, `rate-limit`, `cache`, `typeorm`, `queue`, `i18n`, `mail`, `storage`, `observe`, `common`, `templates`, `security`, `auth`, `integrations`) plus `types`, `main`, `module`, `files`, and sideEffects policy. Atomic checks: (a) every planned subpath has an export, (b) types resolve, (c) no heavy deps added.
- **CLI(s)**: `npm run build`, `npm pack --dry-run`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `package.json`, `tsup.config.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-0-subpath-exports` (shared with `P0-03b` … `P0-03c`)
- **Commit**: `chore(package): define subpath exports and publish metadata`
- **Testing**: `npm run build && npm pack --dry-run`.

### `P0-03b` — Create module skeleton folders and placeholder APIs
- **Description**: Add skeleton files for each planned module with placeholder `forRoot/forRootAsync/register` or setup helpers matching the module type, plus shared core tokens/types (`XNestModuleOptions`, option helpers). No external integrations wired. Atomic checks: (a) every subpath has an index/skeleton, (b) placeholders are type-safe, (c) no runtime side effects.
- **CLI(s)**: `npm run typecheck`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/core/*`, `src/config/index.ts`, `src/swagger/index.ts`, `src/csrf/index.ts`, `src/security-headers/index.ts`, `src/logger/index.ts`, `src/cache/index.ts`, `src/typeorm/index.ts`, `src/rate-limit/index.ts`, `src/queue/index.ts`, `src/i18n/index.ts`, `src/mail/index.ts`, `src/storage/index.ts`, `src/observe/index.ts`, `src/common/index.ts`, `src/templates/index.ts`, `src/security/index.ts`, `src/auth/index.ts`, `src/integrations/index.ts`
  - **Modified**: `src/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-0-subpath-exports` (shared)
- **Commit**: `chore(package): scaffold module folders and placeholder apis`
- **Testing**: `npm run typecheck && npm run build`.

### `P0-03c` — Add subpath import smoke tests
- **Description**: Add smoke tests that import built/root-source subpath entries (CJS/ESM where practical) to prevent export-map regressions. Use Vitest; mock nothing. Atomic checks: (a) root import passes, (b) representative subpath imports pass, (c) test fails on missing export.
- **CLI(s)**: `npm run build && npm test`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `test/exports.spec.ts` (or `src/exports.spec.ts`)
  - **Modified**: `package.json` (test script/include only if needed)
  - **Deleted**: None
- **Branch**: `feat/phase-0-subpath-exports` (shared)
- **Commit**: `test(package): add subpath export smoke tests`
- **Testing**: `npm run build && npm test`.

### `P0-04a` — Add CI workflow
- **Description**: Add GitHub Actions CI for install, lint, typecheck, test, and build on PR/push. Keep workflow minimal and deterministic; no secrets except default GitHub token. Atomic checks: (a) workflow runs core scripts, (b) uses Node LTS matrix/pinned version policy, (c) no publish step.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `.github/workflows/ci.yml`
  - **Modified**: None
  - **Deleted**: None
- **Branch**: `feat/phase-0-ci-release` (shared with `P0-04b` … `P0-04c`)
- **Commit**: `ci(release): add ci workflow for lint typecheck test build`
- **Testing**: Local dry run of commands; GitHub Actions workflow syntax review.

### `P0-04b` — Add Changesets and release workflow
- **Description**: Initialize Changesets and add a release workflow using Changesets + npm publish. Configure `next`/`latest` dist-tag strategy and document required npm token secret name (no value). Atomic checks: (a) `.changeset/config.json` exists, (b) release workflow uses Changesets, (c) no npm token committed.
- **CLI(s)**: `npx changeset init`
- **Package(s)**: `@changesets/cli`
- **File(s)/Folder(s)**:
  - **Added**: `.github/workflows/release.yml`, `.changeset/config.json`, `.changeset/README.md`
  - **Modified**: `package.json`, `README.md`
  - **Deleted**: None
- **Branch**: `feat/phase-0-ci-release` (shared)
- **Commit**: `ci(release): add changesets and npm release workflow`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`; validate workflow YAML syntax.

### `P0-04c` — Add release scripts and dist-tag documentation
- **Description**: Add npm scripts for changeset/version/release and document dist-tag policy (`next` for prerelease, `latest` for stable) and required `NPM_TOKEN` secret. Atomic checks: (a) scripts exist, (b) README documents secret name only, (c) no credentials.
- **CLI(s)**: `npm run build`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `package.json`, `README.md`
  - **Deleted**: None
- **Branch**: `feat/phase-0-ci-release` (shared)
- **Commit**: `chore(release): add changeset scripts and dist-tag docs`
- **Testing**: `npm run build`; manual README review.

### `P0-05a` — Add benchmark scripts and baseline format
- **Description**: Create bootstrap and HTTP overhead benchmark scripts plus a baseline JSON format and README instructions. Benchmarks must be smoke-safe and avoid flaky micro-thresholds in CI. Atomic checks: (a) scripts run locally, (b) baseline JSON committed, (c) no network calls.
- **CLI(s)**: `npm install -D autocannon tinybench`, `npm run bench:smoke`
- **Package(s)**: `autocannon`, `tinybench` (or equivalent)
- **File(s)/Folder(s)**:
  - **Added**: `scripts/bench/bootstrap.bench.ts`, `scripts/bench/http-overhead.bench.ts`, `scripts/bench/compare.ts`, `bench/baseline.json`, `bench/README.md`
  - **Modified**: `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-0-benchmarks` (shared with `P0-05b`)
- **Commit**: `chore(bench): add benchmark scripts and baseline format`
- **Testing**: `npm run typecheck && npm run bench:smoke`.

### `P0-05b` — Wire benchmark commands and CI smoke step
- **Description**: Add `bench`, `bench:smoke`, and `bench:compare` scripts and a non-flaky CI smoke bench step/profile. Atomic checks: (a) scripts exist, (b) CI runs smoke bench only, (c) compare exits non-zero on regression over threshold.
- **CLI(s)**: `npm run bench:smoke`, `npm run bench:compare`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `package.json`, `.github/workflows/ci.yml`, `scripts/bench/compare.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-0-benchmarks` (shared)
- **Commit**: `ci(bench): wire benchmark scripts and smoke benchmark step`
- **Testing**: `npm run bench:smoke && npm run bench:compare`.

### `P0-06a` — Scaffold NestJS 12 example app workspace
- **Description**: Create `examples/nest12-app` workspace package with NestJS 12 dependencies and scripts. Use local `xnest-kit` workspace/file reference. Atomic checks: (a) example has own package.json, (b) depends on NestJS 12.x, (c) no secrets.
- **CLI(s)**: `npm install`
- **Package(s)**: `@nestjs/common@^12`, `@nestjs/core@^12`, `@nestjs/platform-express@^12`, `@nestjs/platform-fastify@^12`, `reflect-metadata`, `rxjs`
- **File(s)/Folder(s)**:
  - **Added**: `examples/nest12-app/package.json`, `examples/nest12-app/tsconfig.json`
  - **Modified**: `package.json` (workspaces), `package-lock.json`
  - **Deleted**: None
- **Branch**: `feat/phase-0-example-nest12` (shared with `P0-06b` … `P0-06c`)
- **Commit**: `chore(example): scaffold nestjs 12 smoke example workspace`
- **Testing**: `npm install`; `npm run -w examples/nest12-app build` (after source exists).

### `P0-06b` — Add example app source and health endpoint
- **Description**: Add minimal NestJS app (`main.ts`, `app.module.ts`, controller/health endpoint) consuming local `xnest-kit` exports where available. Keep behavior smoke-level only. Atomic checks: (a) app boots, (b) health endpoint responds, (c) uses workspace dependency.
- **CLI(s)**: `npm run start:dev --workspace=examples/nest12-app`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `examples/nest12-app/src/main.ts`, `examples/nest12-app/src/app.module.ts`, `examples/nest12-app/src/app.controller.ts`
  - **Modified**: None
  - **Deleted**: None
- **Branch**: `feat/phase-0-example-nest12` (shared)
- **Commit**: `feat(example): add nestjs 12 smoke app and health endpoint`
- **Testing**: Manual smoke run; e2e in `P0-06c`.

### `P0-06c` — Add example e2e smoke and Fastify profile toggle
- **Description**: Add e2e smoke test for Express default and a small Fastify run/profile toggle for smoke-level verification. Atomic checks: (a) e2e passes on Express default, (b) Fastify profile boots, (c) no production secrets.
- **CLI(s)**: `npm run test:e2e --workspace=examples/nest12-app`
- **Package(s)**: `supertest` (dev/test as needed)
- **File(s)/Folder(s)**:
  - **Added**: `examples/nest12-app/test/app.e2e-spec.ts`
  - **Modified**: `examples/nest12-app/src/main.ts`, `examples/nest12-app/package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-0-example-nest12` (shared)
- **Commit**: `test(example): add nestjs 12 express and fastify smoke coverage`
- **Testing**: `npm run build && npm run test:e2e --workspace=examples/nest12-app`.

### `P0-07a` — Verify NestJS 12 package versions and peer ranges
- **Description**: Verify latest NestJS 12.x versions and record exact versions/ranges for `@nestjs/common`, `@nestjs/core`, and platform packages. Update compatibility notes with evidence. Atomic checks: (a) exact versions recorded, (b) peer range decision documented, (c) no speculative ranges left unlabeled.
- **CLI(s)**: `npm view @nestjs/core@^12 version`, `npm view @nestjs/common@^12 version`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `docs/compatibility-matrix.md`
  - **Modified**: `README.md`
  - **Deleted**: None
- **Branch**: `feat/phase-0-compat-matrix` (shared with `P0-07b` … `P0-07c`)
- **Commit**: `docs(compat): record nestjs 12 versions and peer ranges`
- **Testing**: `npm run format:check`; manual verification of recorded versions.

### `P0-07b` — Verify NestJS 12 official module APIs
- **Description**: Verify official package names/APIs for `@nestjs/i18n`, `@nestjs/mail`, `@nestjs/authentication`, `@nestjs/authorization`, `@nestjs/storage`, built-in CSRF (`enableCsrfProtection`), and Swagger setup API. Record gaps/fallbacks. Atomic checks: (a) each module has status, (b) CSRF/Swagger signatures noted, (c) fallbacks documented.
- **CLI(s)**: `npm view @nestjs/i18n version`, `npm view @nestjs/swagger version` (and other confirmed packages)
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `docs/compatibility-matrix.md`, `docs/roadmap.md`
  - **Deleted**: None
- **Branch**: `feat/phase-0-compat-matrix` (shared)
- **Commit**: `docs(compat): verify nestjs 12 module apis and built-ins`
- **Testing**: `npm run format:check`; manual review against official NestJS 12 docs.

### `P0-07c` — Record replica-client assumptions and risks
- **Description**: Record Valkey/Postgres replica options for selected clients (TypeORM + ioredis/redis client), including read/write routing and failover caveats. Atomic checks: (a) Postgres replica semantics noted, (b) Valkey replica semantics noted, (c) risks linked to roadmap.
- **CLI(s)**: None
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `docs/compatibility-matrix.md`
  - **Deleted**: None
- **Branch**: `feat/phase-0-compat-matrix` (shared)
- **Commit**: `docs(compat): document postgres and valkey replica assumptions`
- **Testing**: `npm run format:check`.

### `P0-08a` — Define 12.x.y versioning and dist-tag policy
- **Description**: Document the `12.x.y` version policy and `next`/`latest` dist-tag rules, including migration path from `0.0.6`. Atomic checks: (a) policy matches NestJS major 12, (b) migration path documented, (c) no publish performed.
- **CLI(s)**: `npm pack --dry-run`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `docs/release-versioning.md`
  - **Modified**: `README.md`, `docs/roadmap.md`
  - **Deleted**: None
- **Branch**: `feat/phase-0-version-alignment` (shared with `P0-08b` … `P0-08c`)
- **Commit**: `docs(release): define 12.x.y versioning and dist-tag policy`
- **Testing**: `npm run format:check`.

### `P0-08b` — Configure Changesets pre-release flow for 12.0.0-next
- **Description**: Configure Changesets/pre-release flow for `12.0.0-next.*` and ensure package metadata is publish-ready. Atomic checks: (a) pre-release config documented, (b) package metadata valid, (c) no real publish credentials.
- **CLI(s)**: `npx changeset pre enter next` (when starting prerelease), `npm pack --dry-run`
- **Package(s)**: `@changesets/cli`
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `package.json`, `.changeset/config.json`, `CHANGELOG.md`
  - **Deleted**: None
- **Branch**: `feat/phase-0-version-alignment` (shared)
- **Commit**: `chore(release): configure changesets prerelease for 12.0.0-next`
- **Testing**: `npm run lint && npm run typecheck && npm run build && npm pack --dry-run`.

### `P0-08c` — Add release checklist
- **Description**: Add a release checklist covering prepublish checks, tags, changelog, and publish steps for `next` and `latest`. Atomic checks: (a) checklist includes tests/bench/build, (b) includes dist-tag confirmation, (c) no secrets.
- **CLI(s)**: None
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `docs/release-checklist.md` (or section in `docs/release-versioning.md`)
  - **Modified**: `README.md`
  - **Deleted**: None
- **Branch**: `feat/phase-0-version-alignment` (shared)
- **Commit**: `docs(release): add 12.x release checklist`
- **Testing**: `npm run format:check`.

## Phase Gate (end of phase)

- [ ] Full unit tests + coverage pass: `npm run lint && npm run typecheck && npm test && npm run build`.
- [ ] Package exports/subpath skeleton builds and smoke imports pass.
- [ ] Example NestJS 12 app runs (Express default + Fastify smoke profile).
- [ ] Benchmark smoke/baseline scripts run (`npm run bench:smoke`).
- [ ] Compatibility matrix confirms NestJS 12 versions/APIs and replica assumptions.
- [ ] Versioning policy documented (`0.0.6` -> `12.0.0-next.*` -> `12.0.0`).
- [ ] Each atomic commit pushed on its umbrella branch; PRs merged into `main` in this exact order:
  `P0-01a` → `P0-01b` → `P0-01c` → `P0-02a` → `P0-02b` → `P0-02c` → `P0-02d` → `P0-03a` → `P0-03b` → `P0-03c` → `P0-04a` → `P0-04b` → `P0-04c` → `P0-05a` → `P0-05b` → `P0-06a` → `P0-06b` → `P0-06c` → `P0-07a` → `P0-07b` → `P0-07c` → `P0-08a` → `P0-08b` → `P0-08c`.
- [ ] Status for umbrella IDs `P0-01` … `P0-08` set to `✅ Done` in [`docs/roadmap.md`](../roadmap.md) (atomic IDs tracked here).
