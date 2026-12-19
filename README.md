<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Compatibility (NestJS 12)

`xnest-kit` targets the NestJS 12 line. Verified versions and peer ranges are
recorded in [`docs/compatibility-matrix.md`](docs/compatibility-matrix.md).

- Verified NestJS packages (2026-12-16): `@nestjs/common@12.7.2`,
  `@nestjs/core@12.7.2`, `@nestjs/platform-express@12.7.2`,
  `@nestjs/platform-fastify@12.7.2`, `@nestjs/platform-node@12.7.2`,
  `@nestjs/testing@12.7.2`, `@nestjs/cli@12.0.15`.
- Package engine: `node ^20.19.0 || >=22.12.0`.
- Peer/range decision: keep runtime deps on Nest 12 (`^12.x`); align app/dev
  Nest packages to the same verified 12.x line. No unverified ranges are
  documented as supported.

## Application setup

`xnest-kit` no longer ships a bootstrap wrapper, config module or rate-limit
module. Create the app with Nest's `NestFactory.create()` and apply the
callable configs from the subpath exports directly:

```ts
import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { loggerConfig } from 'xnest-kit/logger';
import { securityConfig } from 'xnest-kit/security';
import { AppModule } from './app.module.js';

const app = await NestFactory.create(AppModule, {
  logger: new ConsoleLogger(loggerConfig()),
});

const security = securityConfig({
  cors: { origin: 'https://app.example.com' },
  csrf: {},
});
app.useSecurityHeaders(security.headers);
app.enableCors(security.cors);
if (security.csrf) app.enableCsrfProtection(security.csrf);

app.enableShutdownHooks();
await app.listen(3000);
```

Rate limiting uses Nest's own `ThrottlerModule` with `throttleConfig`:

```ts
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { throttleConfig } from 'xnest-kit/rate-limit';

@Module({
  imports: [ThrottlerModule.forRoot(throttleConfig())],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
```

The example also honors the `DISABLE_LOGGER`, `DISABLE_RATE_LIMIT`,
`DISABLE_SECURITY` and `DISABLE_CSRF` env flags.

For logging, `loggerConfig` is ready-to-use `ConsoleLoggerOptions`: pass it
directly to `new ConsoleLogger(loggerConfig)` or call it to override values
(`loggerConfig({ json: false }, process.env)`). It enables `json` in production
only and masks common secret fields by default.

For docs, `swaggerConfig` is a ready-to-use config object and a resolver. Pass
it directly or call it with overrides, for example
`swaggerConfig({ ui: 'scalar', scalar: { theme: 'moon' } })`. Apply the resolved
options in your own OpenAPI setup after the app is created. `path` sets the UI
mount path (`docs` by default) and the JSON document is served at
`/${path}-json` (`/docs-json` by default), matching Nest's own default.
`ui: 'scalar'` mounts Scalar's API Reference on that path instead of Nest's
built-in Swagger UI. Scalar requires the optional
`@scalar/nestjs-api-reference` peer; `ui: false` mounts the JSON document only.
Scalar loads its browser bundle from jsDelivr by default. Use
`scalar: { cdn: '<url>' }` to pin or replace that URL; add a custom CDN origin
to your CSP as well. `scalar: { nonce: '<nonce>' }` can be used with a
nonce-based CSP.

`auth` documents `bearer`, `apiKey` and `cookie` schemes. API keys can
live in a `header`, query string or `cookie`; the `cookie` scheme defaults to
`__Host-sid`, the secure session cookie issued by `@nestjs/authentication`.
Override it with `{ name: 'sid' }` when `cookie.secure` is disabled:

```ts
swaggerConfig({
  auth: {
    bearer: true,
    cookie: true,
    apiKey: { name: 'x-api-key', in: 'header' },
  },
});
```

## Security

`securityConfig` is a ready-to-use config object and a resolver for Nest's
built-in `app.useSecurityHeaders()`, `app.enableCors()` and
`app.enableCsrfProtection()` hooks. No Helmet dependency is needed. Security
headers and CORS are on by default; CORS uses Nest's defaults (`{}`). CSRF is
opt-in with `csrf: {}`.

```ts
const security = securityConfig({
  cors: { origin: 'https://app.example.com' },
  csrf: {
    trustedOrigins: ['https://admin.example.com'],
    exclude: ['/webhooks/github'],
  },
});
app.useSecurityHeaders(security.headers);
app.enableCors(security.cors);
if (security.csrf) app.enableCsrfProtection(security.csrf);
```

Skip the hook calls to disable the corresponding settings. `headers` always
resolves to a `SecurityHeadersOptions` value and `cors` to CORS options
(default `{}`); override individual Nest options there, for example
`securityConfig({ headers: { contentSecurityPolicy: false } })` or
`securityConfig({ cors: { origin: 'https://app.example.com' } })`. Default
headers keep `Referrer-Policy: no-referrer` and
`X-Frame-Options: DENY`, enable HSTS only when `NODE_ENV=production`, and extend
`script-src` with `https://cdn.jsdelivr.net` and `'unsafe-inline'` so Scalar's
CDN UI works out of the box. Any Nest security-header, CORS or CSRF option can
be passed through `headers`, `cors` and `csrf`. A boolean CORS value is rejected;
pass an options object or delegate instead. Nest's CSRF check is browser-metadata based
(`Sec-Fetch-Site` / `Origin` fallback), so requests from non-browser clients or
proxies that rewrite `Host` may need explicit `trustedOrigins` or route
exclusions.

## TypeORM

`xnest-kit/typeorm` exports `typeormConfig` / `resolveConfig` (zod-validated env
config, throws on invalid values). Both are callable namespace factories:
calling one returns a `registerAs('typeorm', ...)` config with `KEY` and
`asProvider()`. The static `typeormConfig` is the default namespace, so it can
be passed straight to `forRootAsync`.

```ts
import { TypeOrmModule } from '@nestjs/typeorm';
import { resolveConfig, typeormConfig } from 'xnest-kit/typeorm';

// Default namespace
@Module({
  imports: [TypeOrmModule.forRootAsync(typeormConfig.asProvider())],
})
export class AppModule {}

// A fresh namespace (equivalent to the form above)
TypeOrmModule.forRootAsync(typeormConfig().asProvider());

// Overrides win over env-resolved defaults
TypeOrmModule.forRootAsync(typeormConfig({ logging: true }).asProvider());
TypeOrmModule.forRootAsync(resolveConfig({ logging: true }).asProvider());

// Direct options, when needed (namespace factories resolve lazily)
const options = typeormConfig()();
```

| Variable                         | Maps to                                                | Default    |
| -------------------------------- | ------------------------------------------------------ | ---------- |
| `DATABASE_TYPE`                  | `type`                                                 | `postgres` |
| `DATABASE_URL`                   | `url` for a single connection                          | _(none)_   |
| `DATABASE_URLS`                  | `url` + `replication`; first URL is the writer/primary | _(none)_   |
| `DATABASE_SYNCHRONIZE`           | `synchronize`                                          | `false`    |
| `DATABASE_LOGGING`               | `logging`                                              | `false`    |
| `DATABASE_AUTO_LOAD_ENTITIES`    | `autoLoadEntities`                                     | `false`    |
| `DATABASE_RETRY_ATTEMPTS`        | `retryAttempts`                                        | `10`       |
| `DATABASE_RETRY_DELAY`           | `retryDelay`                                           | `3000`     |
| `DATABASE_MANUAL_INITIALIZATION` | `manualInitialization`                                 | `false`    |
| `DATABASE_SSL`                   | `ssl` (`true`/`1` or `false`/`0`)                      | `false`    |

`DATABASE_URLS` is comma-separated; blank entries are ignored. When it has
more than one URL, the first becomes `replication.master` and the rest become
`replication.slaves`. Booleans accept `true`/`1` and `false`/`0`; numbers must
be non-negative integers. Missing values use the defaults above; invalid values
throw a zod error when the namespace factory is resolved.

`DATABASE_SSL` maps to TypeORM's `ssl` option as a boolean. For TLS settings
that need more than on/off (CA bundle, `rejectUnauthorized`, server name, mTLS),
configure `ssl`/driver `extra` directly in your app's TypeORM options.

- Credentials come from the URLs supplied by the application; none are
  hardcoded by this package.
- Replication uses TypeORM's native `replication.master` / `replication.slaves`
  shape and existing driver option types.
- **Writes/migrations/transactions must use primary.** Do not rely on replica
  reads after writes; replication lag can make replicas stale.
- Read scaling is opt-in at query level (TypeORM replication/query-runner
  behavior). Avoid runtime query interception magic.

## Cache

`xnest-kit/cache` exports `cacheConfig` / `resolveConfig` as callable
`registerAs('cache', ...)` namespaces. Pass `asProvider()` to Nest's own
`CacheModule.registerAsync()`, call the config for a fresh namespace, or call
the namespace itself for plain options.

```ts
import { CacheModule } from '@nestjs/cache-manager';
import { cacheConfig } from 'xnest-kit/cache';

@Module({
  imports: [CacheModule.registerAsync(cacheConfig.asProvider())],
})
export class AppModule {}

CacheModule.registerAsync(cacheConfig().asProvider());
CacheModule.register(cacheConfig()());
const provider = cacheConfig({ ttl: 5_000 }).asProvider();
```

| Variable                         | Maps to                         | Default |
| -------------------------------- | ------------------------------- | ------- |
| `CACHE_TTL`                      | `ttl` (ms)                      | unset   |
| `CACHE_REFRESH_THRESHOLD`        | `refreshThreshold`              | unset   |
| `CACHE_NAMESPACE`                | Keyv namespace and `namespace`  | unset   |
| `CACHE_NON_BLOCKING`             | `nonBlocking`                   | `false` |
| `CACHE_IS_GLOBAL`                | `isGlobal`                      | `false` |
| `CACHE_REDIS_URL`                | single Redis store              | unset   |
| `CACHE_REDIS_URLS`               | primary + fallback Redis stores | unset   |
| `CACHE_REDIS_CONNECTION_TIMEOUT` | Keyv Redis connect timeout (ms) | unset   |

TTL values are milliseconds. Without a Redis URL the in-memory default is used.
Set `CACHE_REDIS_URL` for a single Redis instance. For multiple instances,
`CACHE_REDIS_URLS` takes precedence: its first URL is the blocking primary store
and the rest become non-blocking fallback stores (matching TypeORM's
primary-first `DATABASE_URLS` convention and cache-manager's tiered `stores`
order). A no-op `error` listener is attached to each store so a dropped Redis
connection cannot crash the process.

Install `@keyv/redis` when using Redis stores. To supply application-owned
adapters instead, pass `stores` through `cacheConfig({ stores: [...] })`; caller
options are applied last and replace the env-derived stores. Blank or invalid
env values are rejected when the namespace is resolved.

## Queue

`xnest-kit/queue` exports a callable `queueConfig` / `resolveConfig` namespace
for BullMQ's shared root connection. Per-queue names and processors stay with
Nest's `BullModule.registerQueue()`.

```ts
import { BullModule } from '@nestjs/bullmq';
import { queueConfig } from 'xnest-kit/queue';

@Module({
  imports: [BullModule.forRootAsync(queueConfig.asProvider())],
})
export class AppModule {}

BullModule.forRoot(queueConfig()());
BullModule.forRootAsync(queueConfig({ prefix: 'orders' }).asProvider());
```

| Variable                    | Maps to                           | Default     |
| --------------------------- | --------------------------------- | ----------- |
| `QUEUE_REDIS_HOST`          | `connection.host`                 | `localhost` |
| `QUEUE_REDIS_PORT`          | `connection.port`                 | `6379`      |
| `QUEUE_REDIS_USERNAME`      | `connection.username`             | unset       |
| `QUEUE_REDIS_PASSWORD`      | `connection.password`             | unset       |
| `QUEUE_REDIS_DB`            | `connection.db`                   | unset       |
| `QUEUE_PREFIX`              | `prefix`                          | unset       |
| `QUEUE_MANUAL_REGISTRATION` | `extraOptions.manualRegistration` | `false`     |

A caller override of `connection` replaces the whole env-derived connection
object. Invalid ports, booleans or empty strings throw when resolved.

## I18n

`xnest-kit/i18n` exports a callable `i18nConfig` / `resolveConfig` namespace.
The default loader reads `<I18N_PATH>/<locale>/<namespace>.json`; pass an
absolute path through `loader` when catalogs are bundled elsewhere.

```ts
import { join } from 'node:path';
import { I18nModule, JsonI18nLoader } from '@nestjs/i18n';
import { i18nConfig } from 'xnest-kit/i18n';

@Module({
  imports: [
    I18nModule.forRootAsync(
      i18nConfig({
        loader: new JsonI18nLoader({ path: join(import.meta.dirname, 'i18n') }),
      }).asProvider(),
    ),
  ],
})
export class AppModule {}

I18nModule.forRoot(i18nConfig()());
```

| Variable                 | Maps to            | Default    |
| ------------------------ | ------------------ | ---------- |
| `I18N_PATH`              | loader `path`      | `i18n`     |
| `I18N_WATCH`             | loader `watch`     | `false`    |
| `I18N_DEFAULT_LOCALE`    | `defaultLocale`    | `en`       |
| `I18N_SUPPORTED_LOCALES` | `supportedLocales` | unset      |
| `I18N_MISSING_KEY`       | `missingKey`       | `fallback` |
| `I18N_LOG_MISSING_KEYS`  | `logMissingKeys`   | `once`     |
| `I18N_RESPONSE_HEADERS`  | `responseHeaders`  | `true`     |

`I18N_SUPPORTED_LOCALES` is comma-separated and does not trim entries.
Resolvers, formatters, explicit fallbacks and `imports` remain application
options. Invalid enums or booleans throw when the namespace is resolved.

## Mail

`xnest-kit/mail` exports a callable `mailConfig` / `resolveConfig` namespace.
The default transport writes `.eml` files under `MAIL_DIRECTORY` for local
development; choose `log`, `smtp` or `resend` through `MAIL_TRANSPORT`, or pass
any transport instance via overrides.

```ts
import { MailModule } from '@nestjs/mail';
import { mailConfig } from 'xnest-kit/mail';

@Module({
  imports: [MailModule.forRootAsync(mailConfig.asProvider())],
})
export class AppModule {}

MailModule.forRoot(mailConfig({ from: 'App <app@example.com>' })());
```

| Variable               | Maps to                                  | Default    |
| ---------------------- | ---------------------------------------- | ---------- |
| `MAIL_TRANSPORT`       | transport (`file`/`log`/`smtp`/`resend`) | `file`     |
| `MAIL_DIRECTORY`       | `FileMailTransport` directory            | `var/mail` |
| `MAIL_LOG_BODY`        | `LogMailTransport` body logs             | `true`     |
| `SMTP_URL`             | `SmtpTransport` URL                      | unset      |
| `SMTP_POOL`            | `SmtpTransport` pool                     | `true`     |
| `SMTP_START_TLS`       | `SmtpTransport` `startTls`               | unset      |
| `RESEND_API_KEY`       | `ResendTransport` API key                | unset      |
| `MAIL_FROM`            | `from`                                   | unset      |
| `MAIL_REPLY_TO`        | `replyTo`                                | unset      |
| `MAIL_TEMPLATE_DIR`    | `FileTemplateEngine` directory           | unset      |
| `MAIL_TEMPLATE_LAYOUT` | `FileTemplateEngine` layout              | unset      |
| `MAIL_TEMPLATE_CACHE`  | `FileTemplateEngine` cache               | unset      |
| `MAIL_RETRY_ATTEMPTS`  | `retry` (`0` disables retries)           | unset      |

`SMTP_URL` is required when `MAIL_TRANSPORT=smtp`, and `RESEND_API_KEY` is
required when `MAIL_TRANSPORT=resend`. Other transports and template engines
can be passed as overrides. Template files are copied by the application, not
by this package.

## Storage

`xnest-kit/storage` exports a callable `storageConfig` / `resolveConfig`
namespace that creates one Nest `StorageModule` disk from env. Applications
needing several disks pass them through `disks` overrides.

```ts
import { StorageModule } from '@nestjs/storage';
import { storageConfig } from 'xnest-kit/storage';

@Module({
  imports: [StorageModule.forRootAsync(storageConfig.asProvider())],
})
export class AppModule {}

StorageModule.forRoot(storageConfig({ default: 'uploads' })());
```

| Variable                      | Maps to                          | Default                 |
| ----------------------------- | -------------------------------- | ----------------------- |
| `STORAGE_DRIVER`              | `local` or `s3`                  | `local`                 |
| `STORAGE_DEFAULT_DISK`        | disk name and `default`          | `private`               |
| `STORAGE_ROOT`                | local disk root                  | `storage`               |
| `STORAGE_SIGNING_KEY`         | signed-url key (minimum 32)      | unset                   |
| `STORAGE_PUBLIC_URL`          | disk `publicUrl`                 | unset                   |
| `STORAGE_SIGNED_URL_BASE_URL` | signed-url route                 | `${APP_URL}/signed`     |
| `APP_URL`                     | local public/signed URL fallback | `http://localhost:3000` |
| `S3_ENDPOINT`                 | `S3Disk` endpoint                | unset                   |
| `S3_REGION`                   | `S3Disk` region                  | `us-east-1`             |
| `S3_BUCKET`                   | `S3Disk` bucket                  | `xnest-kit`             |
| `S3_FORCE_PATH_STYLE`         | `S3Disk` `forcePathStyle`        | `false`                 |
| `AWS_ACCESS_KEY_ID`           | S3 credentials                   | SDK default             |
| `AWS_SECRET_ACCESS_KEY`       | S3 credentials                   | SDK default             |
| `AWS_SESSION_TOKEN`           | S3 credentials                   | SDK default             |

A local disk is for development, not multi-instance production storage. Keep
signing keys secret; missing/short keys are rejected when supplied. Invalid
driver names or booleans throw when the namespace is resolved.

## Observe

`xnest-kit/observe` exports a callable `observeConfig` / `resolveConfig`
namespace targeting NestJS Observe's `ObserveOptions`. Create the module with
Nest's `createObserveModule()`; this package does not wrap it.

```ts
import { createObserveModule } from '@nestjs/observe';
import { Module } from '@nestjs/common';
import { observeConfig } from 'xnest-kit/observe';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [ObserveModule.forRootAsync(observeConfig.asProvider())],
})
export class AppModule {}
```

Pass `instrument: ObserveInstrument` to `NestFactory.create()` and call
`app.enableShutdownHooks()` so buffered telemetry is flushed.

| Variable                           | Maps to                  | Default                          |
| ---------------------------------- | ------------------------ | -------------------------------- |
| `OBSERVE_ENABLED`                  | `enabled`                | `true`                           |
| `OBSERVE_APP_KEY`                  | `appKey`                 | unset                            |
| `OBSERVE_APP_SECRET`               | `appSecret`              | unset                            |
| `OBSERVE_SERVICE_ID`               | `serviceId`              | `xnest-kit-app`                  |
| `OBSERVE_SERVICE_VERSION`          | `serviceVersion`         | SDK inference                    |
| `OBSERVE_ENDPOINT`                 | `endpoint`               | `https://observe-api.nestjs.com` |
| `OBSERVE_FLUSH_INTERVAL`           | `flushInterval`          | `5000`                           |
| `OBSERVE_SHUTDOWN_FLUSH_TIMEOUT`   | `shutdownFlushTimeout`   | `2000`                           |
| `OBSERVE_RUNTIME_METRICS`          | `runtimeMetrics`         | `true`                           |
| `OBSERVE_RUNTIME_METRICS_INTERVAL` | `runtimeMetricsInterval` | `60000`                          |
| `OBSERVE_FORWARD_LOGS`             | `forwardLogs`            | `false`                          |
| `OBSERVE_DEBUG`                    | `debug`                  | `false`                          |

Set a real `OBSERVE_SERVICE_ID` (and the Observe credentials written by
`npx @nestjs/observe link`) in production. Invalid booleans, integers over the
allowed lengths or empty strings throw when the namespace is resolved.

## Versioning and releases

`xnest-kit` aligns its **major version with the NestJS major line** (`12.x.y` targets NestJS 12). Minor versions add backward-compatible features; patch versions ship backward-compatible fixes. See [`docs/release-versioning.md`](docs/release-versioning.md) for the full policy.

## CI and releases

CI runs lint, typecheck, tests, and build on pushes and pull requests to `dev`/`master` across the supported Node LTS versions.

Releases are managed with [Changesets](https://changesets.dev):

```bash
# add a changeset for your change
$ npm run changeset

# apply pending changesets to package.json and CHANGELOG.md
$ npm run version
```

Versioning starts at the `12.0.0` baseline; the existing `0.0.x` tags and npm versions are left untouched. Add a changeset with `npm run changeset`, then push to `master`: the release workflow opens or updates a **Version Packages** PR. Merging that PR publishes the new version from GitHub Actions.

Publishing uses npm Trusted Publishing with GitHub OIDC. Configure a trusted publisher on npmjs.com for `xVnDev/xnest-kit`, workflow filename `release.yml`, with `npm publish` allowed (enable `npm dist-tag` only if you manage tags separately). The `publish` job is the only job with `id-token: write`; no long-lived npm token is stored in the repository. Node 24.x from `setup-node` satisfies the npm CLI 11.5.1+ requirement. Trusted publisher configurations created after 2026-09-03 allow only `npm stage publish` by default, so `npm publish` must be selected explicitly.

### Dist-tag policy

- `next`: while `.changeset/pre.json` is in `pre` mode (`npm run pre:enter`), the Version Packages PR produces prerelease versions and the workflow publishes them to `next`.
- `latest`: after `npm run pre:exit`, stable versions are published to `latest`.

The workflow only runs on pushes to `master`. Publishing is done in GitHub Actions only; the local `release`/`release:next` scripts have been removed.

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

This project is already instrumented. To connect it, run this and approve the code it prints at [observe.nestjs.com/link](https://observe.nestjs.com/link) - signing up for free if you have no account:

```bash
$ npx @nestjs/observe link
```

It writes the app key and secret into `.env` and makes every `nest start` script (`start`, `start:dev`, `start:debug`) load it. In production, set `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment instead.

Or do it by hand: create an application and an API key at [observe.nestjs.com](https://observe.nestjs.com), and set the pair as `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment the app runs in.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
