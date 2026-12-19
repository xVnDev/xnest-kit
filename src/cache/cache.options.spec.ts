import type { CacheModuleAsyncOptions } from '@nestjs/cache-manager';
import { describe, expect, it } from 'vitest';

import { cacheConfig, resolveConfig } from './index.js';

describe('cacheConfig', () => {
  it('is a callable namespaced config factory', () => {
    expect(typeof cacheConfig).toBe('function');
    expect(typeof resolveConfig).toBe('function');
    expect(cacheConfig().KEY).toBe(cacheConfig.KEY);

    const provider = cacheConfig.asProvider();
    expect(provider).toMatchObject({
      inject: [cacheConfig.KEY],
      useFactory: expect.any(Function),
    });
    expect(provider.useFactory(cacheConfig()())).toEqual(cacheConfig()());

    const asyncOptions: CacheModuleAsyncOptions[] = [
      cacheConfig.asProvider(),
      cacheConfig().asProvider(),
      cacheConfig({ ttl: 1000 }).asProvider(),
    ];
    expect(asyncOptions).toHaveLength(3);
  });

  it('resolves defaults and env values', () => {
    expect(resolveConfig({}, {})()).toMatchObject({
      nonBlocking: false,
      isGlobal: false,
    });

    expect(
      resolveConfig(
        {},
        {
          CACHE_TTL: '1000',
          CACHE_REFRESH_THRESHOLD: '500',
          CACHE_NAMESPACE: 'orders',
          CACHE_NON_BLOCKING: 'true',
          CACHE_IS_GLOBAL: '1',
        },
      )(),
    ).toMatchObject({
      ttl: 1000,
      refreshThreshold: 500,
      namespace: 'orders',
      nonBlocking: true,
      isGlobal: true,
    });
  });

  it('applies caller overrides last', () => {
    expect(
      resolveConfig({ ttl: 5, isGlobal: true }, { CACHE_TTL: '1000' })(),
    ).toMatchObject({ ttl: 5, isGlobal: true });
  });

  it('throws on invalid env values', () => {
    expect(() => resolveConfig({}, { CACHE_NON_BLOCKING: 'yes' })()).toThrow();
    expect(() => resolveConfig({}, { CACHE_TTL: '-1' })()).toThrow();
  });
});
