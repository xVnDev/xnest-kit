<p align="center">
  <a href="https://nestjs.com/" target="_blank" rel="noreferrer"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="NestJS logo" /></a>
</p>

<h1 align="center">xnest-kit</h1>
<p align="center">Thin, zod-validated config helpers and an auth toolkit for <a href="https://docs.nestjs.com">NestJS 12</a>. First-party APIs, no bundled runtime dependencies.</p>

<p align="center">
  <a href="https://www.npmjs.com/package/xnest-kit"><img src="https://img.shields.io/npm/v/xnest-kit?style=flat-square" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/xnest-kit"><img src="https://img.shields.io/npm/dm/xnest-kit?style=flat-square" alt="npm downloads" /></a>
  <a href="https://www.npmjs.com/package/xnest-kit"><img src="https://img.shields.io/npm/l/xnest-kit?style=flat-square" alt="license" /></a>
  <a href="https://bundlephobia.com/package/xnest-kit"><img src="https://badgen.net/packagephobia/publish/xnest-kit" alt="Bundle size" /></a>
  <a href="https://github.com/xVnDev/xnest-kit/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/xVnDev/xnest-kit/ci.yml?branch=dev&label=CI&style=flat-square" alt="CI" /></a>
  <a href="https://github.com/xVnDev/xnest-kit/security/code-scanning"><img src="https://img.shields.io/badge/CodeQL-enabled-181717?logo=github&style=flat-square" alt="CodeQL" /></a>
  <a href="https://sonarcloud.io/summary/new_code?id=xVnDev_xnest-kit"><img src="https://sonarcloud.io/api/project_badges/measure?project=xVnDev_xnest-kit&metric=alert_status" alt="SonarQube quality gate" /></a>
  <a href="https://sonarcloud.io/summary/new_code?id=xVnDev_xnest-kit"><img src="https://sonarcloud.io/api/project_badges/measure?project=xVnDev_xnest-kit&metric=coverage" alt="SonarQube coverage" /></a>
</p>

<p align="center">NestJS config toolkit ? Zod env validation ? TypeORM ? BullMQ ? Cache (Redis/Keyv) ? I18n ? Mail ? Storage ? Swagger/Scalar ? Observe ? Security ? Throttler ? Auth</p>

## Why

- **Config-first:** returns plain Nest options + `KEY`/`asProvider()` for config subpaths; `auth` composes first-party auth modules through `XNestAuthModule`.
- **Zero bundled runtime deps:** `@nestjs/common` is the only required peer.
- **Zod-validated env:** fail-fast on invalid values; caller overrides win.
- **Tree-shakeable:** ESM/CJS subpath exports, `sideEffects: false`.

## Install

```bash
npm install xnest-kit
# install peers for the subpaths you use, e.g.:
npm install @nestjs/typeorm typeorm pg zod
# auth peers:
npm install @nestjs/authentication @nestjs/authorization typeorm
```

## Quick start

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

await app.listen(3000);
```

## Compatibility

- **NestJS:** 12.x (see [compatibility matrix](docs/compatibility-matrix.md))
- **Node.js:** `^20.19.0 || >=22.12.0`
- **Modules:** ESM-first + CJS exports (`type: module`)

## Features

Config subpaths return plain Nest options; `auth` provides a thin `XNestAuthModule` over the first-party auth modules. **Ready** = implemented + tested. **Planned** = placeholder.

| Subpath        | Status  | Export                                        | Docs                                 |
| -------------- | ------- | --------------------------------------------- | ------------------------------------ |
| `logger`       | Ready   | `loggerConfig`                                | [README](src/logger/README.md)       |
| `security`     | Ready   | `securityConfig`                              | [README](src/security/README.md)     |
| `swagger`      | Ready   | `swaggerConfig`                               | [README](src/swagger/README.md)      |
| `rate-limit`   | Ready   | `throttleConfig`                              | [README](src/rate-limit/README.md)   |
| `typeorm`      | Ready   | `typeormConfig` / `resolveConfig`             | [README](src/typeorm/README.md)      |
| `cache`        | Ready   | `cacheConfig` / `resolveConfig`               | [README](src/cache/README.md)        |
| `queue`        | Ready   | `queueConfig` / `resolveConfig`               | [README](src/queue/README.md)        |
| `i18n`         | Ready   | `i18nConfig` / `resolveConfig`                | [README](src/i18n/README.md)         |
| `mail`         | Ready   | `mailConfig` / `resolveConfig`                | [README](src/mail/README.md)         |
| `storage`      | Ready   | `storageConfig` / `resolveConfig`             | [README](src/storage/README.md)      |
| `observe`      | Ready   | `observeConfig` / `resolveConfig`             | [README](src/observe/README.md)      |
| `common`       | Partial | `zodBooleanEnv`, `zodCsvEnv`, `zodIntegerEnv` | [README](src/common/README.md)       |
| `auth`         | Ready   | `XNestAuthModule` / `authConfig`              | [README](src/auth/README.md)         |
| `templates`    | Planned | placeholder                                   | [README](src/templates/README.md)    |
| `integrations` | Planned | placeholder                                   | [README](src/integrations/README.md) |

## License

[MIT](LICENSE)
