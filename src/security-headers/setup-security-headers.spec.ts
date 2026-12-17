import 'reflect-metadata';

import type { INestApplication } from '@nestjs/common';
import { Controller, Get } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { resolveSecurityHeadersOptions } from './security-headers.options.js';
import { setupSecurityHeaders } from './setup-security-headers.js';

@Controller()
class HeadersController {
  @Get('health')
  health(): object {
    return { status: 'ok' };
  }
}

async function createApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [HeadersController],
  }).compile();
  return moduleRef.createNestApplication();
}

describe('security header options', () => {
  it('uses secure defaults and keeps HSTS production-only by default', () => {
    expect(
      resolveSecurityHeadersOptions({ env: { NODE_ENV: 'test' } }),
    ).toEqual({
      enabled: true,
      helmet: {
        contentSecurityPolicy: {
          directives: {
            'script-src': [
              "'self'",
              'https://cdn.jsdelivr.net',
              "'unsafe-inline'",
            ],
          },
        },
        hsts: false,
        referrerPolicy: { policy: 'no-referrer' },
        xFrameOptions: { action: 'deny' },
      },
    });
    expect(
      resolveSecurityHeadersOptions({ env: { NODE_ENV: 'production' } }).helmet
        .hsts,
    ).toBe(true);
  });

  it('respects disable switches and explicit option mapping', () => {
    expect(resolveSecurityHeadersOptions({ enabled: false }).enabled).toBe(
      false,
    );
    expect(resolveSecurityHeadersOptions({ disabled: true }).enabled).toBe(
      false,
    );

    const resolved = resolveSecurityHeadersOptions({
      env: { NODE_ENV: 'production' },
      hsts: { maxAge: 600 },
      contentSecurityPolicy: false,
      referrerPolicy: { policy: 'same-origin' },
      xFrameOptions: { action: 'sameorigin' },
      overrides: { crossOriginOpenerPolicy: { policy: 'same-origin' } },
    });

    expect(resolved.helmet).toMatchObject({
      contentSecurityPolicy: false,
      hsts: { maxAge: 600 },
      referrerPolicy: { policy: 'same-origin' },
      xFrameOptions: { action: 'sameorigin' },
      crossOriginOpenerPolicy: { policy: 'same-origin' },
    });
  });

  it('does not copy environment values into header options', () => {
    const resolved = resolveSecurityHeadersOptions({
      env: { NODE_ENV: 'production', DB_PASSWORD: 'do-not-log-this' },
    });

    expect(JSON.stringify(resolved)).not.toContain('do-not-log-this');
  });

  it('does not register middleware when disabled', () => {
    const use = vi.fn();
    const app = { use } as unknown as INestApplication;

    setupSecurityHeaders(app, { disabled: true });
    setupSecurityHeaders(app, { enabled: false });

    expect(use).not.toHaveBeenCalled();
  });
});

describe('setupSecurityHeaders', () => {
  it('applies helmet defaults without leaking environment values', async () => {
    const app = await createApp();

    setupSecurityHeaders(app, {
      env: { NODE_ENV: 'test', DB_PASSWORD: 'do-not-log-this' },
    });
    await app.init();

    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200);

    expect(response.headers['content-security-policy']).toContain(
      "default-src 'self'",
    );
    expect(response.headers['content-security-policy']).toContain(
      "script-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'",
    );
    expect(response.headers['content-security-policy']).toContain(
      "style-src 'self' https: 'unsafe-inline'",
    );
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
    expect(response.headers['strict-transport-security']).toBeUndefined();
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(JSON.stringify(response.headers)).not.toContain('do-not-log-this');
    await app.close();
  });

  it('enables HSTS in production', async () => {
    const app = await createApp();

    setupSecurityHeaders(app, { env: { NODE_ENV: 'production' } });
    await app.init();

    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200);

    expect(response.headers['strict-transport-security']).toContain('max-age=');
    await app.close();
  });
});
