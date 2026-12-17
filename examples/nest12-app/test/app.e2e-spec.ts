import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { securityConfig } from 'xnest-kit/security';
import { AppModule } from '../dist/app.module.js';

const expectedHealth = { status: 'ok', toolkit: true };

function expectSecurityHeaders(headers: Record<string, unknown>): void {
  expect(headers['content-security-policy']).toContain("default-src 'self'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['referrer-policy']).toBe('no-referrer');
}

describe('nest12 example (Express default)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await NestFactory.create(AppModule, { logger: false });
    app.useSecurityHeaders(securityConfig().headers);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('responds to GET /health with security headers', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200, expectedHealth);

    expectSecurityHeaders(response.headers);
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
    app.useSecurityHeaders(securityConfig().headers);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('responds to GET /health with security headers on the Fastify adapter', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200, expectedHealth);

    expectSecurityHeaders(response.headers);
  });
});
