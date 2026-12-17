import 'reflect-metadata';
import { ConsoleLogger } from '@nestjs/common';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import {
  bootstrapXNestApp,
  loggerConfig,
  securityConfig,
  swaggerConfig,
} from 'xnest-kit';
import { AppModule } from './app.module.js';

const isDisabled = (feature: string): boolean =>
  process.env[`DISABLE_${feature}`] === 'true';

const setupOptions = {
  port: process.env.PORT ?? 3000,
  security: isDisabled('SECURITY')
    ? false
    : securityConfig(isDisabled('CSRF') ? {} : { csrf: {} }),
  swagger: isDisabled('SWAGGER')
    ? false
    : swaggerConfig({
        title: 'xnest-kit NestJS 12 example',
        version: '1.0.0',
        description: 'Smoke example for xnest-kit',
        path: 'reference',
        ui: 'scalar',
      }),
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
