import { BadRequestException } from '@nestjs/common';
import { CacheModule, CACHE_MANAGER } from '@nestjs/cache-manager';
import { HttpClientModule } from '@nestjs/http-client';
import { Test } from '@nestjs/testing';
import type { Cache } from 'cache-manager';
import type { HttpClient } from '@nestjs/http-client';
import { describe, expect, it, vi } from 'vitest';

import {
  XNEST_AUTH_OPTIONS,
  XNEST_PASSWORD_BREACH_CACHE_PREFIX,
  XNEST_PASSWORD_BREACH_HTTP_CLIENT,
} from '../auth.constants.js';
import { resolveConfig } from '../auth.options.js';
import { PasswordBreachService } from './password-breach.service.js';

const password = 'password123';
// Known SHA-1 of "password123", used only to derive the HIBP k-anonymity
// prefix/suffix for assertions (never a stored or authentication hash).
const hash = 'CBFDAC6008F9CAB4083784CBD1874F76618D2A97';
const prefix = hash.slice(0, 5);
const suffix = hash.slice(5);
const cacheKey = `${XNEST_PASSWORD_BREACH_CACHE_PREFIX}${prefix}`;

function createService(
  overrides: {
    cache?: Partial<Cache>;
    http?: Partial<HttpClient>;
    failOpen?: boolean;
    minBreachCount?: number;
  } = {},
) {
  const cache = {
    get: vi.fn<Cache['get']>().mockResolvedValue(undefined),
    set: vi.fn<Cache['set']>().mockResolvedValue(undefined),
    ...overrides.cache,
  } as unknown as Cache;
  const http = {
    get: vi.fn<HttpClient['get']>(),
    ...overrides.http,
  } as unknown as HttpClient;
  const authOptions = resolveConfig(
    {
      passwordBreach: {
        enabled: true,
        cacheTtl: 60_000,
        ...(overrides.failOpen === undefined
          ? {}
          : { failOpen: overrides.failOpen }),
        ...(overrides.minBreachCount === undefined
          ? {}
          : { minBreachCount: overrides.minBreachCount }),
      },
    },
    {},
  )();
  const service = new PasswordBreachService(cache, http, authOptions);
  return { service, cache, http };
}

describe('PasswordBreachService', () => {
  it('exposes the named HTTP client token and cache key prefix', () => {
    expect(XNEST_PASSWORD_BREACH_HTTP_CLIENT).toBe(
      'xnest_auth_password_breach',
    );
    expect(cacheKey).toBe(`xnest:auth:password-breach:${prefix}`);
    expect(XNEST_AUTH_OPTIONS).toBeTypeOf('symbol');
  });

  it('sends only the SHA-1 prefix, caches the range, and reports a clean password', async () => {
    const body = `AAAA${'0'.repeat(35)}:1\r\n${suffix}:0\r\n`;
    const { service, cache, http } = createService();
    vi.mocked(http.get).mockResolvedValueOnce({ data: body } as any);

    await expect(service.check(password)).resolves.toEqual({
      breached: false,
      count: 0,
      checked: true,
    });
    expect(http.get).toHaveBeenCalledWith('/range/:prefix', {
      params: { prefix },
      responseType: 'text',
    });
    expect(cache.set).toHaveBeenCalledWith(cacheKey, body, 60_000);
  });

  it('reports breached passwords and rejects them in assertNotBreached', async () => {
    const body = `${suffix}:42\r\n`;
    const { service, cache, http } = createService();
    vi.mocked(cache.get).mockResolvedValue(body);

    await expect(service.check(password)).resolves.toEqual({
      breached: true,
      count: 42,
      checked: true,
    });
    expect(http.get).not.toHaveBeenCalled();
    await expect(service.assertNotBreached(password)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('resolves assertNotBreached for a clean password', async () => {
    const { service, cache } = createService();
    vi.mocked(cache.get).mockResolvedValueOnce(`${suffix}:0\r\n`);

    await expect(service.assertNotBreached(password)).resolves.toBeUndefined();
  });

  it('respects minBreachCount', async () => {
    const { service, cache } = createService({ minBreachCount: 3 });
    vi.mocked(cache.get).mockResolvedValueOnce(`${suffix}:2\r\n`);

    await expect(service.check(password)).resolves.toEqual({
      breached: false,
      count: 2,
      checked: true,
    });
  });

  it('fails open when the upstream is unavailable by default', async () => {
    const { service, cache, http } = createService();
    vi.mocked(http.get).mockRejectedValueOnce(new Error('upstream down'));

    await expect(service.check(password)).resolves.toEqual({
      breached: false,
      count: 0,
      checked: false,
    });
    expect(cache.set).not.toHaveBeenCalled();
  });

  it('fails closed when failOpen is false', async () => {
    const { service, http } = createService({ failOpen: false });
    vi.mocked(http.get).mockRejectedValueOnce(new Error('upstream down'));

    await expect(service.check(password)).rejects.toThrow('upstream down');
  });

  it('ignores malformed lines in the range body', async () => {
    const { service, cache } = createService();
    vi.mocked(cache.get).mockResolvedValueOnce(
      `not-a-line\r\n${suffix}:NaN\r\n`,
    );

    await expect(service.check(password)).resolves.toEqual({
      breached: false,
      count: 0,
      checked: true,
    });
  });

  it('returns count 0 when no line matches the suffix', async () => {
    const { service, cache } = createService();
    vi.mocked(cache.get).mockResolvedValueOnce(
      `\r\nno-colon\r\n${'0'.repeat(35)}:99\r\n`,
    );

    await expect(service.check(password)).resolves.toEqual({
      breached: false,
      count: 0,
      checked: true,
    });
  });

  it('matches suffixes case-insensitively', async () => {
    const { service, cache } = createService();
    vi.mocked(cache.get).mockResolvedValueOnce(`${suffix.toLowerCase()}:5\r\n`);

    await expect(service.check(password)).resolves.toEqual({
      breached: true,
      count: 5,
      checked: true,
    });
  });

  it('works through Nest DI with CACHE_MANAGER and a named HttpClient', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(new Response(`${suffix}:7\r\n`, { status: 200 }));
    const authOptions = resolveConfig(
      { passwordBreach: { enabled: true, cacheTtl: 60_000 } },
      {},
    )();

    const moduleRef = await Test.createTestingModule({
      imports: [
        CacheModule.register({ isGlobal: true }),
        HttpClientModule.register({
          name: XNEST_PASSWORD_BREACH_HTTP_CLIENT,
          baseUrl: 'https://api.pwnedpasswords.com',
          fetch,
        }),
      ],
      providers: [
        { provide: XNEST_AUTH_OPTIONS, useValue: authOptions },
        PasswordBreachService,
      ],
    }).compile();

    const cache = moduleRef.get<Cache>(CACHE_MANAGER);
    const service = moduleRef.get(PasswordBreachService);

    await expect(service.check(password)).resolves.toEqual({
      breached: true,
      count: 7,
      checked: true,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    const [requestUrl] = fetch.mock.calls[0] ?? [];
    expect(requestUrl).toBeInstanceOf(URL);
    expect((requestUrl as URL).href).toBe(
      `https://api.pwnedpasswords.com/range/${prefix}`,
    );
    await expect(cache.get<string>(cacheKey)).resolves.toBe(`${suffix}:7\r\n`);

    await expect(service.check(password)).resolves.toEqual({
      breached: true,
      count: 7,
      checked: true,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    await moduleRef.close();
  });
});
