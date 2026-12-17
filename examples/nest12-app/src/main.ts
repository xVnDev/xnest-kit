import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { setupSecurityHeaders } from 'xnest-kit/security-headers';
import { AppModule } from './app.module.js';

const app =
  process.env.EXAMPLE_HTTP_ADAPTER === 'fastify'
    ? await NestFactory.create<NestFastifyApplication>(
        AppModule,
        new FastifyAdapter(),
      )
    : await NestFactory.create(AppModule);

setupSecurityHeaders(app);

await app.listen(process.env.PORT ?? 3000);
