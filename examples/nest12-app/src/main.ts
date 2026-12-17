import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { setupOpenApi } from 'xnest-kit/swagger';
import { setupSecurityHeaders } from 'xnest-kit/security-headers';
import { setupCsrf } from 'xnest-kit/csrf';
import { AppModule } from './app.module.js';

const app =
  process.env.EXAMPLE_HTTP_ADAPTER === 'fastify'
    ? await NestFactory.create<NestFastifyApplication>(
        AppModule,
        new FastifyAdapter(),
      )
    : await NestFactory.create(AppModule);

await setupOpenApi(app, {
  enabled: true,
  title: 'xnest-kit NestJS 12 example',
  version: '1.0.0',
  description: 'Smoke example for xnest-kit',
  path: 'openapi.json',
  docsPath: 'reference',
  ui: 'scalar',
});

setupSecurityHeaders(app);
setupCsrf(app);

await app.listen(process.env.PORT ?? 3000);
