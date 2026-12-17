import type { INestApplication } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { resolveCsrfOptions } from './csrf.options.js';
import { setupCsrf } from './setup-csrf.js';

describe('CSRF options', () => {
  it('uses safe defaults and normalizes optional values', () => {
    expect(resolveCsrfOptions()).toEqual({ enabled: true, csrf: {} });
    expect(
      resolveCsrfOptions({
        trustedOrigins: ['https://admin.example.com'],
        exclude: ['/webhooks/github'],
      }),
    ).toEqual({
      enabled: true,
      csrf: {
        trustedOrigins: ['https://admin.example.com'],
        exclude: ['/webhooks/github'],
      },
    });
  });

  it('respects disable switches', () => {
    expect(resolveCsrfOptions({ enabled: false }).enabled).toBe(false);
    expect(resolveCsrfOptions({ disabled: true }).enabled).toBe(false);
  });

  it('guards invalid option values', () => {
    expect(() =>
      resolveCsrfOptions({ trustedOrigins: ['ok', 1] as unknown as string[] }),
    ).toThrow(/trustedOrigins/);
    expect(() =>
      resolveCsrfOptions({ exclude: [123] as unknown as string[] }),
    ).toThrow(/exclude/);
    expect(() =>
      resolveCsrfOptions({ exclude: [{ path: '/x' }] as unknown as string[] }),
    ).toThrow(/exclude/);
  });

  it('accepts route info objects for exclusions', () => {
    expect(
      resolveCsrfOptions({
        exclude: [{ path: '/webhooks', method: 1, version: '1' }],
      }),
    ).toEqual({
      enabled: true,
      csrf: { exclude: [{ path: '/webhooks', method: 1, version: '1' }] },
    });
  });
});

describe('setupCsrf', () => {
  it('calls the built-in Nest CSRF API with mapped options', () => {
    const enableCsrfProtection = vi.fn();
    const app = { enableCsrfProtection } as unknown as INestApplication;
    const exclude = (request: unknown) =>
      (request as { path?: string }).path === '/health';

    setupCsrf(app, {
      trustedOrigins: ['https://admin.example.com'],
      exclude,
    });

    expect(enableCsrfProtection).toHaveBeenCalledWith({
      trustedOrigins: ['https://admin.example.com'],
      exclude,
    });
  });

  it('is a no-op when disabled', () => {
    const enableCsrfProtection = vi.fn();
    const app = { enableCsrfProtection } as unknown as INestApplication;

    setupCsrf(app, { disabled: true });
    setupCsrf(app, { enabled: false });

    expect(enableCsrfProtection).not.toHaveBeenCalled();
  });

  it('rejects unsupported options explicitly', () => {
    const enableCsrfProtection = vi.fn();
    const app = { enableCsrfProtection } as unknown as INestApplication;

    expect(() =>
      setupCsrf(app, {
        trustedOrigins: ['https://admin.example.com'],
        ignoredTokens: true,
      } as unknown as Parameters<typeof setupCsrf>[1]),
    ).toThrow(/Unsupported CSRF options: ignoredTokens/);
    expect(enableCsrfProtection).not.toHaveBeenCalled();
  });
});
