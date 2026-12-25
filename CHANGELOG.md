# Changelog

All notable changes to this package will be documented in this file.

This project uses [Changesets](https://github.com/changesets/changesets) for versioning.
The major version tracks the supported NestJS major line (see `docs/release-versioning.md`).

## 12.1.3

### Patch Changes

- Add the `auth` subpath: `XNestAuthModule.forRoot(...)` composes `@nestjs/authentication` and `@nestjs/authorization` with pass-through options, TypeORM entities/stores, default credential providers, handlers and feature-gated built-in controllers following the Nest auth docs. Add `authConfig` / `resolveConfig` for zod-validated `AUTH_*` env defaults with `KEY` / `asProvider()` and caller overrides applied last. Add optional breached-password checks against Pwned Passwords using cached k-anonymity lookups with a named `@nestjs/http-client` client and `failOpen` defaulting to `true`. Update the README feature table, auth README, compatibility matrix and roadmap to mark `auth` as Ready.
- a196781: Simplify package documentation and publish metadata: rewrite the root README, move feature docs into per-subpackage READMEs with native-NestJS comparison and Zod env-validation examples, and compact package.json exports/keywords/links to reduce npm package size.

## 12.1.2

### Patch Changes

- adc3d0b: Simplify the TypeORM, cache, queue, i18n, mail, storage and Observe subpaths to callable zod-validated `registerAs` config namespaces that target Nest's first-party module options and expose `KEY` / `asProvider()` without wrapper modules. Env values are validated at resolution time, caller overrides win, and shared namespace helpers live in `src/common/config.ts`. The cache config can build Keyv Redis stores from `CACHE_REDIS_URL` / `CACHE_REDIS_URLS`: the first URL is the blocking primary store and the rest become non-blocking fallbacks, mirroring TypeORM's primary-first `DATABASE_URLS` convention. Document every subpath's status in the README feature table and refresh the compatibility matrix and roadmap to match the shipped APIs.

## 12.1.2

### Patch Changes

- simple-infra-configs: Simplify the TypeORM, cache, queue, i18n, mail, storage and Observe subpaths to callable zod-validated `registerAs` config namespaces that target Nest's first-party module options and expose `KEY` / `asProvider()` without wrapper modules. Env values are validated at resolution time, caller overrides win, and shared namespace helpers live in `src/common/config.ts`. The cache config can build Keyv Redis stores from `CACHE_REDIS_URL` / `CACHE_REDIS_URLS`: the first URL is the blocking primary store and the rest become non-blocking fallbacks, mirroring TypeORM's primary-first `DATABASE_URLS` convention. Document every subpath's status in the README feature table and refresh the compatibility matrix and roadmap to match the shipped APIs.

## 12.1.1

### Patch Changes

- 6a47828: Simplify the public API surface for the 12.1.x line by removing unused `config`/`core` exports and replacing the rate-limit module wrapper with a single `throttleConfig` helper.

## 12.1.0

### Minor Changes

- d4323ff: Simplify the logger subpath to a single `loggerConfig` export. It can be used
  directly as `ConsoleLoggerOptions` or called with overrides and an env record.
  JSON output defaults to enabled only in production, and common secret fields
  are redacted by default. The pino-based module, service, middleware and request
  context helpers are removed.
- 6749a3a: Replace the `securityHeaders`, `csrf` and `cors` bootstrap options and their public setup helpers with a single callable `securityConfig`, mirroring `swaggerConfig`. Security headers, CORS and CSRF now call Nest's built-in `app.useSecurityHeaders()`, `app.enableCors()` and `app.enableCsrfProtection()` hooks directly, and the `helmet` dependency is removed. Pass `security: securityConfig({ csrf: {} })` to enable CSRF or `security: false` to skip all three. `SecurityOptions` is the only security type: `headers` always holds `SecurityHeadersOptions` and `cors` always holds CORS options (default `{}`, using Nest's defaults), while `csrf` is optional and off by default. A boolean CORS value is rejected. The default CSP still allows Scalar's jsDelivr bundle and inline bootstrap script.
- 9710c4e: Simplify the swagger subpath to a single `swaggerConfig` export. It can be used
  directly as bootstrap options or called with overrides, and keeps optional
  Scalar UI support through `ui: 'scalar'`. Passing the config enables docs, so
  the `enabled` flag is removed. The UI mount path is now named `path` (instead of
  `docsPath`), and the JSON document URL is derived from it as `/${path}-json`,
  matching Nest's default. The setup and option resolver helpers are now internal. Scalar keeps its jsDelivr CDN default and accepts a CSP
  `nonce`; the default security headers now allow that CDN and Scalar's inline
  bootstrap script. Auth options cover bearer, API key and cookie schemes, with a
  `__Host-sid` cookie default for `@nestjs/authentication` sessions.

## 12.0.1

### Patch Changes

- f2cb721: chore(init): scaffold nestjs project with nest-cli

## 12.0.0

- Initial NestJS 12-aligned package baseline.
