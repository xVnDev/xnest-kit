import { createKeyv, createKeyvNonBlocking } from '@keyv/redis';
import type { CacheModuleOptions } from '@nestjs/cache-manager';
import type { Keyv } from 'keyv';
import { z } from 'zod';

import {
  createConfigNamespace,
  withDefaultNamespace,
  type ConfigNamespace,
} from '../common/config.js';
import { zodBooleanEnv, zodCsvEnv, zodIntegerEnv } from '../common/env.js';

/** Environment shape accepted by the cache config resolver. */
export type CacheEnv = NodeJS.ProcessEnv;

const envSchema = z.object({
  CACHE_TTL: zodIntegerEnv.optional(),
  CACHE_REFRESH_THRESHOLD: zodIntegerEnv.optional(),
  CACHE_NAMESPACE: z.string().min(1).optional(),
  CACHE_NON_BLOCKING: zodBooleanEnv.default(false),
  CACHE_IS_GLOBAL: zodBooleanEnv.default(false),
  CACHE_REDIS_URL: z.string().min(1).optional(),
  CACHE_REDIS_URLS: zodCsvEnv.optional(),
  CACHE_REDIS_CONNECTION_TIMEOUT: zodIntegerEnv.optional(),
});

type ParsedCacheEnv = z.infer<typeof envSchema>;

/**
 * Builds the Keyv stores described by the cache environment.
 *
 * `CACHE_REDIS_URLS` takes precedence over `CACHE_REDIS_URL`. As with TypeORM's
 * `DATABASE_URLS`, the first URL is the primary store and the rest become
 * fallback stores. Fallbacks use `createKeyvNonBlocking()` so a failing replica
 * never blocks a primary-store operation. Returns `undefined` when no URL is
 * configured, leaving cache-manager's in-memory default intact.
 */
function resolveStores(parsed: ParsedCacheEnv): Keyv[] | undefined {
  const urls =
    parsed.CACHE_REDIS_URLS ??
    (parsed.CACHE_REDIS_URL === undefined ? [] : [parsed.CACHE_REDIS_URL]);

  if (urls.length === 0) {
    return undefined;
  }

  const adapterOptions = {
    ...(parsed.CACHE_NAMESPACE === undefined
      ? {}
      : { namespace: parsed.CACHE_NAMESPACE }),
    ...(parsed.CACHE_REDIS_CONNECTION_TIMEOUT === undefined
      ? {}
      : { connectionTimeout: parsed.CACHE_REDIS_CONNECTION_TIMEOUT }),
  };

  return urls.map((url, index) => {
    const store =
      index === 0
        ? createKeyv(url, adapterOptions)
        : createKeyvNonBlocking(url, adapterOptions);
    // Keyv throws when a store emits `error` without a listener.
    store.on('error', () => undefined);
    return store;
  });
}

/**
 * Resolves {@link CacheModuleOptions} from env defaults and overrides.
 *
 * Numeric TTL values are milliseconds. Redis stores are created from
 * `CACHE_REDIS_URL` / `CACHE_REDIS_URLS`; pass `stores` through `options` to
 * supply application-owned adapters instead. Caller options are applied last.
 */
function resolveDefaults(
  options: Partial<CacheModuleOptions>,
  env: CacheEnv,
): CacheModuleOptions {
  const parsed = envSchema.parse(env);
  const stores = resolveStores(parsed);

  return {
    ...(parsed.CACHE_TTL === undefined ? {} : { ttl: parsed.CACHE_TTL }),
    ...(parsed.CACHE_REFRESH_THRESHOLD === undefined
      ? {}
      : { refreshThreshold: parsed.CACHE_REFRESH_THRESHOLD }),
    ...(parsed.CACHE_NAMESPACE === undefined
      ? {}
      : { namespace: parsed.CACHE_NAMESPACE }),
    ...(stores === undefined ? {} : { stores }),
    nonBlocking: parsed.CACHE_NON_BLOCKING,
    isGlobal: parsed.CACHE_IS_GLOBAL,
    ...options,
  };
}

/** Creates a namespaced cache config from env defaults and overrides. */
export const resolveConfig = (
  options: Partial<CacheModuleOptions> = {},
  env: CacheEnv = process.env,
): ConfigNamespace<CacheModuleOptions> =>
  createConfigNamespace('cache', () => resolveDefaults(options, env));

/** Callable config that also exposes the default namespace's `KEY`/`asProvider()`. */
export type CacheConfig = typeof resolveConfig &
  ConfigNamespace<CacheModuleOptions>;

const defaultNamespace = resolveConfig();

/**
 * Cache configuration for `xnest-kit/cache`.
 *
 * @example
 * ```ts
 * CacheModule.registerAsync(cacheConfig.asProvider());
 * ```
 */
export const cacheConfig: CacheConfig = withDefaultNamespace(
  resolveConfig,
  defaultNamespace,
);
