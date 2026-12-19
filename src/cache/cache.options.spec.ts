import type { CacheModuleAsyncOptions } from '@nestjs/cache-manager';
import { Keyv } from 'keyv';
import { describe, expect, it } from 'vitest';

import { cacheConfig, resolveConfig } from './index.js';

function adapter(store: Keyv): {
  throwOnConnectError: boolean;
  connectionTimeout?: number;
} {
  return store.store as unknown as {
    throwOnConnectError: boolean;
    connectionTimeout?: number;
  };
}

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
    expect(resolveConfig({}, {})().stores).toBeUndefined();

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

  it('creates a blocking primary store from a single Redis URL', () => {
    const stores = resolveConfig(
      {},
      { CACHE_REDIS_URL: 'redis://primary:6379', CACHE_NAMESPACE: 'orders' },
    )().stores as Keyv[];

    expect(stores).toHaveLength(1);
    expect(stores[0]).toBeInstanceOf(Keyv);
    expect(stores[0]?.namespace).toBe('orders');
    expect(adapter(stores[0] as Keyv).throwOnConnectError).toBe(true);

    // The config attaches a no-op listener so a dropped Redis connection
    // cannot crash the process when no application listener is registered.
    expect(() =>
      (stores[0] as Keyv).emit('error', new Error('down')),
    ).not.toThrow();
  });

  it('creates primary and non-blocking fallback stores from multiple Redis URLs', () => {
    const stores = resolveConfig(
      {},
      {
        CACHE_REDIS_URL: 'redis://ignored:6379',
        CACHE_REDIS_URLS: 'redis://primary:6379,redis://replica-a:6379',
        CACHE_REDIS_CONNECTION_TIMEOUT: '1000',
      },
    )().stores as Keyv[];

    expect(stores).toHaveLength(2);
    expect(adapter(stores[0] as Keyv).throwOnConnectError).toBe(true);
    expect(adapter(stores[1] as Keyv).throwOnConnectError).toBe(false);
    expect(adapter(stores[0] as Keyv).connectionTimeout).toBe(1000);
  });

  it('applies caller overrides last', () => {
    const stores = [new Keyv()];
    const resolved = resolveConfig(
      { ttl: 5, isGlobal: true, stores },
      {
        CACHE_TTL: '1000',
        CACHE_REDIS_URL: 'redis://primary:6379',
      },
    )();

    expect(resolved).toMatchObject({ ttl: 5, isGlobal: true, stores });
  });

  it('throws on invalid env values', () => {
    expect(() => resolveConfig({}, { CACHE_NON_BLOCKING: 'yes' })()).toThrow();
    expect(() => resolveConfig({}, { CACHE_TTL: '-1' })()).toThrow();
    expect(() => resolveConfig({}, { CACHE_REDIS_URL: '' })()).toThrow();
    expect(() =>
      resolveConfig({}, { CACHE_REDIS_CONNECTION_TIMEOUT: '-1' })(),
    ).toThrow();
  });
});
