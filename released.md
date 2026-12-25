# Released features

This file records what each `xnest-kit` version exposes. `CHANGELOG.md` keeps the
Changesets-generated history, the README feature table keeps the current status,
and this file is the release-level summary. Version alignment follows
`docs/release-versioning.md`; verified first-party APIs live in
`docs/compatibility-matrix.md`.

## 12.1.3 (pending release)

Patch changeset ready (`12.1.2` to `12.1.3`). Publishing happens when the
**Version Packages** PR is merged on `master`.

### Auth toolkit

- New `auth` subpath: `XNestAuthModule.forRoot(...)` composes
  `@nestjs/authentication` and `@nestjs/authorization` with pass-through options,
  and `authConfig` / `resolveConfig` expose zod-validated `AUTH_*` env defaults
  with `KEY` / `asProvider()` and caller overrides applied last.
- TypeORM entities and store adapters cover every Nest authentication storage
  contract; default session cookie, JWT bearer and optional API key providers plus
  email verification, password reset, magic link and OIDC handlers are included.
- Built-in feature-gated controllers follow the Nest authentication docs:
  auth, sessions, tokens, email verification, password reset, MFA, magic link,
  OIDC, passkeys and API keys under `AUTH_ROUTE_PREFIX` (default `auth`).
- Optional breached-password checks validate new passwords against Pwned
  Passwords with k-anonymity lookups and cached prefix ranges, using a named
  `@nestjs/http-client` client and `CacheModule`. `failOpen` defaults to `true`.
- Added optional peers/dev deps: `@nestjs/authentication`,
  `@nestjs/authorization` and `@nestjs/http-client`.
- Root README, auth README, compatibility matrix and roadmap updated: `auth` is
  now **Ready**.

### Still pending

`templates` and `integrations` remain placeholder subpaths. Use the first-party
Nest packages directly until real helpers are released.

## 12.1.2 (released)

Released via the **Version Packages** PR on `master`.

### Config-only subpaths

Every entry below is a callable `registerAs` namespace with `KEY` and
`asProvider()`; env values are zod-validated at resolution time and caller
overrides are applied last.

| Subpath   | Export                            | First-party target                      | Main env surface                                                               |
| --------- | --------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------ |
| `typeorm` | `typeormConfig` / `resolveConfig` | `@nestjs/typeorm`                       | `DATABASE_URL`, `DATABASE_URLS` (primary + replication), `DATABASE_SSL`        |
| `cache`   | `cacheConfig` / `resolveConfig`   | `@nestjs/cache-manager` + `@keyv/redis` | `CACHE_TTL`, `CACHE_REDIS_URL`, `CACHE_REDIS_URLS` (primary + fallback stores) |
| `queue`   | `queueConfig` / `resolveConfig`   | `@nestjs/bullmq`                        | `QUEUE_REDIS_HOST`, `QUEUE_REDIS_PORT`, `QUEUE_PREFIX`                         |
| `i18n`    | `i18nConfig` / `resolveConfig`    | `@nestjs/i18n`                          | `I18N_PATH`, `I18N_DEFAULT_LOCALE`, `I18N_MISSING_KEY`                         |
| `mail`    | `mailConfig` / `resolveConfig`    | `@nestjs/mail`                          | `MAIL_TRANSPORT`, `SMTP_URL`, `RESEND_API_KEY`, `MAIL_TEMPLATE_DIR`            |
| `storage` | `storageConfig` / `resolveConfig` | `@nestjs/storage`                       | `STORAGE_DRIVER`, `STORAGE_DEFAULT_DISK`, `S3_BUCKET`                          |
| `observe` | `observeConfig` / `resolveConfig` | `@nestjs/observe`                       | `OBSERVE_APP_KEY`, `OBSERVE_APP_SECRET`, `OBSERVE_SERVICE_ID`                  |

### Additional changes

- `src/common/config.ts` provides shared `createConfigNamespace()` and
  `withDefaultNamespace()` helpers; `typeormConfig` now uses them too.
- No wrapper modules, custom DI tokens or `registerAsync` helpers are added.
- Added optional peers/dev deps: `@nestjs/bullmq`, `@nestjs/cache-manager`,
  `@nestjs/i18n`, `@nestjs/mail`, `@nestjs/observe`, `@nestjs/storage`,
  `@keyv/redis`, `bullmq`, `cache-manager` and `keyv`.
- Cache Redis stores attach a no-op `error` listener so a dropped connection
  cannot crash the app; replica-read and failover correctness remain application
  responsibilities.
- README feature/status table, compatibility matrix, roadmap and release
  checklist were refreshed alongside the changeset.

### Still pending

`auth`, `templates` and `integrations` remain placeholder subpaths. Use the
first-party Nest packages directly until real config helpers are released.

## 12.1.1 (released)

Simplified the public API surface: removed unused `config`/`core` exports and
replaced the rate-limit module wrapper with a single `throttleConfig` helper.
Ready-to-use callable configs: `loggerConfig`, `securityConfig`, `swaggerConfig`,
`throttleConfig`.

## 12.1.0 (released)

Introduced the callable config API for logger, security and swagger, including
Scalar API Reference support and native Nest CSRF/headers/CORS hooks.

## 12.0.1 (released)

Initial NestJS 12 baseline release.
