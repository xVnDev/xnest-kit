import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { AppModule } from '../dist/app.module.js';

const expectedHealth = { status: 'ok', toolkit: true };

describe('nest12 example (Express default)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await NestFactory.create(AppModule, { logger: false });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('responds to GET /health', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .expect(200, expectedHealth);
  });
});

describe('nest12 example (Fastify profile)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await NestFactory.create<NestFastifyApplication>(
      AppModule,
      new FastifyAdapter(),
      { logger: false },
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('responds to GET /health on the Fastify adapter', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .expect(200, expectedHealth);
  });
});
