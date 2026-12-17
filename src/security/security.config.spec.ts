import { describe, expect, it, vi } from 'vitest';

import { resolveSecurityConfig, securityConfig } from './security.config.js';

describe('securityConfig', () => {
  it('provides safe defaults in its static and callable forms', () => {
    expect(securityConfig()).toEqual({
      headers: {
        contentSecurityPolicy: {
          directives: {
            scriptSrc: [
              "'self'",
              'https://cdn.jsdelivr.net',
              "'unsafe-inline'",
            ],
          },
        },
        strictTransportSecurity: false,
        referrerPolicy: { policy: 'no-referrer' },
        xFrameOptions: { action: 'deny' },
      },
      cors: {},
    });
    expect(securityConfig().headers).toEqual(securityConfig.headers);
    expect(securityConfig().cors).toEqual(securityConfig.cors);
    expect(securityConfig().csrf).toBeUndefined();
  });

  it('enables HSTS only in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    try {
      expect(securityConfig().headers.strictTransportSecurity).toBe(true);
    } finally {
      vi.unstubAllEnvs();
    }
    expect(securityConfig().headers.strictTransportSecurity).toBe(false);
  });

  it('merges header overrides with the safe defaults', () => {
    const resolved = securityConfig({
      headers: {
        contentSecurityPolicy: false,
        referrerPolicy: { policy: 'same-origin' },
      },
    });

    expect(resolved.headers).toEqual({
      contentSecurityPolicy: false,
      strictTransportSecurity: false,
      referrerPolicy: { policy: 'same-origin' },
      xFrameOptions: { action: 'deny' },
    });
  });

  it('enables CORS by default with Nest options and merges overrides', () => {
    expect(resolveSecurityConfig().cors).toEqual({});
    expect(securityConfig({ cors: { credentials: true } }).cors).toEqual({
      credentials: true,
    });

    const delegate = (_request: unknown) => ({ origin: true });
    expect(securityConfig({ cors: delegate }).cors).toBe(delegate);
    expect(() => securityConfig({ cors: true as never })).toThrow(/options/);
  });

  it('treats CSRF as opt-in through its options object', () => {
    expect(resolveSecurityConfig().csrf).toBeUndefined();
    expect(resolveSecurityConfig({ csrf: {} })).toEqual({
      ...securityConfig(),
      csrf: {},
    });

    const exclude = (request: unknown) =>
      (request as { path?: string }).path === '/health';
    expect(
      securityConfig({
        csrf: {
          trustedOrigins: ['https://admin.example.com'],
          exclude,
        },
      }).csrf,
    ).toEqual({ trustedOrigins: ['https://admin.example.com'], exclude });
  });

  it('can re-resolve an already resolved config', () => {
    const resolved = securityConfig({ csrf: {} });

    expect(resolveSecurityConfig(resolved)).toEqual(resolved);
  });
});
