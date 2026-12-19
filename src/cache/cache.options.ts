import type { CacheModuleOptions } from '@nestjs/cache-manager';
import { z } from 'zod';

import {
  createConfigNamespace,
  withDefaultNamespace,
  type ConfigNamespace,
} from '../common/config.js';
import { zodBooleanEnv, zodIntegerEnv } from '../common/env.js';

/** Environment shape accepted by the cache config resolver. */
export type CacheEnv = NodeJS.ProcessEnv;

const envSchema = z.object({
  CACHE_TTL: zodIntegerEnv.optional(),
  CACHE_REFRESH_THRESHOLD: zodIntegerEnv.optional(),
  CACHE_NAMESPACE: z.string().min(1).optional(),
  CACHE_NON_BLOCKING: zodBooleanEnv.default(false),
  CACHE_IS_GLOBAL: zodBooleanEnv.default(false),
});

/**
 * Resolves {@link CacheModuleOptions} from env defaults and overrides.
 *
 * Numeric TTL values are milliseconds. Store instances cannot be described by
 * environment variables, so pass `stores` through `options` when a Keyv-backed
 * cache is needed.
 */
function resolveDefaults(
  options: Partial<CacheModuleOptions>,
  env: CacheEnv,
): CacheModuleOptions {
  const parsed = envSchema.parse(env);

  return {
    ...(parsed.CACHE_TTL === undefined ? {} : { ttl: parsed.CACHE_TTL }),
    ...(parsed.CACHE_REFRESH_THRESHOLD === undefined
      ? {}
      : { refreshThreshold: parsed.CACHE_REFRESH_THRESHOLD }),
    ...(parsed.CACHE_NAMESPACE === undefined
      ? {}
      : { namespace: parsed.CACHE_NAMESPACE }),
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
