import 'reflect-metadata';
import { ConsoleLogger } from '@nestjs/common';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { bootstrapXNestApp, loggerConfig } from 'xnest-kit';
import { AppModule } from './app.module.js';

const isDisabled = (feature: string): boolean =>
  process.env[`DISABLE_${feature}`] === 'true';

const setupOptions = {
  port: process.env.PORT ?? 3000,
  securityHeaders: isDisabled('SECURITY_HEADERS') ? false : {},
  csrf: isDisabled('CSRF') ? false : { enabled: true },
  swagger: isDisabled('SWAGGER')
    ? false
    : ({
        enabled: true,
        title: 'xnest-kit NestJS 12 example',
        version: '1.0.0',
        description: 'Smoke example for xnest-kit',
        path: 'openapi.json',
        docsPath: 'reference',
        ui: 'scalar',
      } as const),
  appOptions: {
    logger: isDisabled('LOGGER') ? false : new ConsoleLogger(loggerConfig),
  },
  shutdownHooks: true,
} as const;

if (process.env.EXAMPLE_HTTP_ADAPTER === 'fastify') {
  await bootstrapXNestApp<NestFastifyApplication>({
    ...setupOptions,
    module: AppModule,
    adapter: new FastifyAdapter(),
  });
} else {
  await bootstrapXNestApp({
    ...setupOptions,
    module: AppModule,
  });
}
