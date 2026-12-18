/**
 * Minimal NestJS 12 bootstrap for xnest-kit.
 *
 * `src/core` is no longer part of the package, so this example wires the
 * callable configs directly into Nest's own APIs: `ConsoleLogger` /
 * `NestFactory.create()` for logging and the application security hooks for
 * `securityConfig`. Rate limiting is wired in `AppModule`.
 */
import 'reflect-metadata';
import { ConsoleLogger, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { loggerConfig } from 'xnest-kit/logger';
import { securityConfig, type SecurityOptions } from 'xnest-kit/security';

import { AppModule } from './app.module.js';

const isDisabled = (feature: string): boolean =>
  process.env[`DISABLE_${feature}`] === 'true';

const port = Number(process.env.PORT ?? 3000);

/** Apply the resolved config through the adapter-agnostic application hooks. */
function applySecurity(app: INestApplication, security: SecurityOptions): void {
  app.useSecurityHeaders(security.headers);
  app.enableCors(security.cors);
  if (security.csrf) {
    app.enableCsrfProtection(security.csrf);
  }
}

async function bootstrap(): Promise<void> {
  // loggerConfig is plain ConsoleLoggerOptions, not a module or bootstrap flag.
  const logger = isDisabled('LOGGER')
    ? false
    : new ConsoleLogger(loggerConfig());

  const app =
    process.env.EXAMPLE_HTTP_ADAPTER === 'fastify'
      ? await NestFactory.create<NestFastifyApplication>(
          AppModule,
          new FastifyAdapter(),
          { logger },
        )
      : await NestFactory.create(AppModule, { logger });

  if (!isDisabled('SECURITY')) {
    const security = securityConfig(isDisabled('CSRF') ? {} : { csrf: {} });
    applySecurity(app, security);
  }

  app.enableShutdownHooks();
  await app.listen(port);
}

await bootstrap();
