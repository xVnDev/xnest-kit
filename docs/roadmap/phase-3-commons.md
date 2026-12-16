# Phase 3 - Commons (DTO, Validation, Errors, Interceptors)

**Project:** `xnest-kit` | **Phase:** P3 — Commons (DTO, Validation, Errors, Interceptors) | **Base branch:** `main` | **Status:** ⬜ Planned

> Source of truth: [`docs/roadmap.md`](../roadmap.md). Umbrella IDs `P3-01` … `P3-05` stay in the roadmap; this file lists the final atomic split (`P3-01a` … `P3-05c`).
> **Format**: `P<phase>-<umbrella><letter>` — one atomic task = one commit; sibling atomic tasks share one branch (branch per umbrella task). Every atomic task uses the 7-field format: `Description`, `CLI(s)`, `Package(s)`, `File(s)/Folder(s)`, `Branch`, `Commit`, `Testing`.
> **Ordering notes**: (a) `P3-01` provides validation primitives used by `P3-02` and later phases. (b) `P3-03` depends on i18n wrapper presence from P2 but must fail gracefully when i18n is not configured. (c) `P3-04` can integrate with bootstrap after P1-07. (d) `P3-05` integrates with mail from P2.

## NestJS 12 / xnest-kit lens for this phase

- Common utilities are framework-friendly but business-rule free.
- Validation uses Zod schemas with typed DTO helpers; errors are consistent and safe (no internal leak in prod).
- Interceptors/logging must redact sensitive fields and propagate request-id/trace-id.
- i18n integration is optional; fallbacks are deterministic.
- Vitest tests use `vi.fn()` mocks; no real secrets/PII in fixtures.

## Step Summary

Standardize validation, DTOs, error responses, interceptors, and email template foundations so downstream modules and apps share one safe, consistent contract.

## Atomic Tasks

### `P3-01a` — Add ZodValidationPipe
- **Description**: Implement `ZodValidationPipe` for body/query/param/custom source validation with readable issue formatting. Atomic checks: (a) invalid input throws structured validation error, (b) valid input passes/transforms, (c) no secrets echoed in errors.
- **CLI(s)**: `npm test -- common`
- **Package(s)**: `zod`
- **File(s)/Folder(s)**:
  - **Added**: `src/common/validation/zod-validation.pipe.ts`, `src/common/validation/zod-validation.pipe.spec.ts`
  - **Modified**: `src/common/index.ts`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-3-zod-dto` (shared with `P3-01b` … `P3-01c`)
- **Commit**: `feat(common): add zod validation pipe`
- **Testing**: `npm test -- common`.

### `P3-01b` — Add createZodDto and schema helpers
- **Description**: Implement `createZodDto()` and Zod helper utilities for schema composition and OpenAPI-friendly metadata hook when Swagger is present. Atomic checks: (a) DTO type inferred, (b) helper formats issues consistently, (c) no hard Swagger dependency.
- **CLI(s)**: `npm test -- common`
- **Package(s)**: `zod`
- **File(s)/Folder(s)**:
  - **Added**: `src/common/validation/create-zod-dto.ts`, `src/common/validation/zod.helpers.ts`, `src/common/validation/index.ts`
  - **Modified**: `src/common/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-3-zod-dto` (shared)
- **Commit**: `feat(common): add createZodDto and validation helpers`
- **Testing**: `npm test -- common`; `npm run typecheck`.

### `P3-01c` — Export validation utilities and add edge-case tests
- **Description**: Export validation utilities from the common entrypoint and add tests for nested issues, transforms, and custom sources. Atomic checks: (a) subpath exports resolve, (b) nested errors formatted, (c) transforms covered.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `src/common/index.ts`, `src/common/validation/zod-validation.pipe.spec.ts`, `src/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-3-zod-dto` (shared)
- **Commit**: `test(common): cover zod dto validation edge cases`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P3-02a` — Add pagination/query/id schemas and DTOs
- **Description**: Define reusable `PageQuerySchema/Dto`, id schemas (uuid/numeric/slug/date range), and coercion helpers for query params. Atomic checks: (a) defaults/bounds enforced, (b) coercion safe, (c) schemas reusable.
- **CLI(s)**: `npm test -- pagination`
- **Package(s)**: `zod`
- **File(s)/Folder(s)**:
  - **Added**: `src/common/dto/pagination.dto.ts`, `src/common/dto/id.dto.ts`, `src/common/dto/pagination.dto.spec.ts`
  - **Modified**: `src/common/dto/index.ts`, `src/common/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-3-common-dto` (shared with `P3-02b`)
- **Commit**: `feat(common): add pagination query and id dto schemas`
- **Testing**: `npm test -- pagination`.

### `P3-02b` — Add page response contract and exports
- **Description**: Add `PageResponse` schema/helper with meta (`total`, `page`, `limit`, `hasNext`) and export DTO utilities. Atomic checks: (a) meta math correct, (b) response shape stable, (c) exports typed.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/common/dto/page-response.dto.ts`
  - **Modified**: `src/common/dto/index.ts`, `src/common/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-3-common-dto` (shared)
- **Commit**: `feat(common): add page response contract and dto exports`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P3-03a` — Add error contract and mappers
- **Description**: Define standard error contract (`code`, `message`, `details`, `traceId`, `timestamp`, `path`) and mappers for HTTP/Zod/TypeORM/unknown errors. Atomic checks: (a) unknown errors sanitized, (b) Zod issues mapped consistently, (c) trace/path included.
- **CLI(s)**: `npm test -- exception`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/common/filters/error-contract.ts`, `src/common/filters/error-mapper.ts`, `src/common/filters/error-mapper.spec.ts`
  - **Modified**: `src/common/filters/index.ts`, `src/common/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-3-exception-filter` (shared with `P3-03b` … `P3-03c`)
- **Commit**: `feat(common): add error contract and exception mappers`
- **Testing**: `npm test -- exception`.

### `P3-03b` — Add i18n-aware exception filter
- **Description**: Implement `I18nExceptionFilter` with locale-aware message resolution and fallback when i18n is not configured. Atomic checks: (a) works without i18n module, (b) locale key resolution optional, (c) prod hides internal details.
- **CLI(s)**: `npm test -- exception`
- **Package(s)**: None (optional integration with `@nestjs/i18n`)
- **File(s)/Folder(s)**:
  - **Added**: `src/common/filters/i18n-exception.filter.ts`, `src/common/filters/i18n-exception.filter.spec.ts`
  - **Modified**: `src/common/filters/index.ts`, `src/common/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-3-exception-filter` (shared)
- **Commit**: `feat(common): add i18n-aware exception filter`
- **Testing**: `npm test -- exception`.

### `P3-03c` — Harden error sanitization and exports
- **Description**: Ensure sensitive/internal errors are not leaked in production responses and export filter utilities. Atomic checks: (a) stack/internal messages hidden in prod mode, (b) stable codes for known cases, (c) tests cover unknown errors.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `src/common/filters/error-mapper.ts`, `src/common/filters/i18n-exception.filter.ts`, `src/common/filters/i18n-exception.filter.spec.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-3-exception-filter` (shared)
- **Commit**: `fix(common): harden exception sanitization and exports`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

### `P3-04a` — Add timing interceptor
- **Description**: Implement `TimingInterceptor` to measure request duration and emit slow-threshold logs/metadata. Atomic checks: (a) duration measured, (b) slow threshold configurable, (c) no response mutation.
- **CLI(s)**: `npm test -- interceptor`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/common/interceptors/timing.interceptor.ts`, `src/common/interceptors/timing.interceptor.spec.ts`
  - **Modified**: `src/common/interceptors/index.ts`, `src/common/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-3-interceptors` (shared with `P3-04b` … `P3-04c`)
- **Commit**: `feat(common): add timing interceptor`
- **Testing**: `npm test -- interceptor`.

### `P3-04b` — Add logging interceptor with redaction
- **Description**: Implement logging interceptor with request/response metadata, redaction for sensitive fields/headers/body, and request-id/trace-id attachment. Atomic checks: (a) secrets redacted, (b) ids attached, (c) errors logged safely.
- **CLI(s)**: `npm test -- interceptor`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/common/interceptors/logging.interceptor.ts`, `src/common/interceptors/logging.interceptor.spec.ts`
  - **Modified**: `src/common/interceptors/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-3-interceptors` (shared)
- **Commit**: `feat(common): add logging interceptor with redaction`
- **Testing**: `npm test -- interceptor`.

### `P3-04c` — Wire optional interceptor defaults into bootstrap
- **Description**: Wire optional interceptor defaults into bootstrap options and run a smoke bench check for overhead. Atomic checks: (a) opt-in/opt-out works, (b) bootstrap order stable, (c) no excessive overhead in smoke bench.
- **CLI(s)**: `npm run bench:smoke`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: None
  - **Modified**: `src/core/bootstrap.ts`, `src/core/bootstrap.options.ts`, `src/common/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-3-interceptors` (shared)
- **Commit**: `feat(core): wire common interceptors into bootstrap options`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build && npm run bench:smoke`.

### `P3-05a` — Add template contracts and renderer abstraction
- **Description**: Define template key/type contracts (`auth.*`, `account.*`, `security.*`) and renderer abstraction with Handlebars adapter. Atomic checks: (a) renderer interface stable, (b) adapter isolated, (c) no mail send side effects.
- **CLI(s)**: `npm test -- templates`
- **Package(s)**: `handlebars` (or chosen adapter)
- **File(s)/Folder(s)**:
  - **Added**: `src/templates/template.types.ts`, `src/templates/template.renderer.ts`, `src/templates/template.renderer.spec.ts`
  - **Modified**: `src/templates/index.ts`, `package.json`
  - **Deleted**: None
- **Branch**: `feat/phase-3-email-templates` (shared with `P3-05b` … `P3-05c`)
- **Commit**: `feat(templates): add template contracts and renderer abstraction`
- **Testing**: `npm test -- templates`.

### `P3-05b` — Add localized templates and registry
- **Description**: Add localized templates (en/vi) for verify/reset/magic-link/security alert and a registry with fallback locale support. Atomic checks: (a) fallback locale works, (b) missing key handled clearly, (c) templates contain no secrets.
- **CLI(s)**: `npm test -- templates`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/templates/template.registry.ts`, `src/templates/locales/en/*.hbs`, `src/templates/locales/vi/*.hbs`, `src/templates/template.registry.spec.ts`
  - **Modified**: `src/templates/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-3-email-templates` (shared)
- **Commit**: `feat(templates): add localized email templates and registry`
- **Testing**: `npm test -- templates`.

### `P3-05c` — Integrate template renderer with mail service
- **Description**: Integrate renderer hook into mail service and add module wiring/exports. Atomic checks: (a) mail can render by template key, (b) missing template errors are explicit, (c) no PII logged.
- **CLI(s)**: `npm run lint && npm run typecheck && npm test && npm run build`
- **Package(s)**: None
- **File(s)/Folder(s)**:
  - **Added**: `src/templates/template.module.ts`
  - **Modified**: `src/mail/mail.service.ts`, `src/mail/mail.module.ts`, `src/templates/index.ts`
  - **Deleted**: None
- **Branch**: `feat/phase-3-email-templates` (shared)
- **Commit**: `feat(templates): integrate template renderer with mail service`
- **Testing**: `npm run lint && npm run typecheck && npm test && npm run build`.

## Phase Gate (end of phase)

- [ ] Full unit tests + coverage pass: `npm run lint && npm run typecheck && npm test && npm run build`.
- [ ] Common Zod validation/DTO utilities exported and tested.
- [ ] Error contract is consistent, i18n-aware, and safe in production mode.
- [ ] Timing/logging interceptors are reusable and redact sensitive fields.
- [ ] Multi-language email template foundation renders with locale fallback.
- [ ] Each atomic commit pushed on its umbrella branch; PRs merged into `main` in this exact order:
  `P3-01a` → `P3-01b` → `P3-01c` → `P3-02a` → `P3-02b` → `P3-03a` → `P3-03b` → `P3-03c` → `P3-04a` → `P3-04b` → `P3-04c` → `P3-05a` → `P3-05b` → `P3-05c`.
- [ ] Status for umbrella IDs `P3-01` … `P3-05` set to `✅ Done` in [`docs/roadmap.md`](../roadmap.md) (atomic IDs tracked here).
