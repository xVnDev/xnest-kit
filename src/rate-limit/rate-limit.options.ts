import type { InjectionToken, ModuleMetadata } from '@nestjs/common';
import type {
  ThrottlerModuleOptions,
  ThrottlerOptions,
  ThrottlerStorage,
} from '@nestjs/throttler';

export const DEFAULT_RATE_LIMIT_TTL_MS = 60_000;
export const DEFAULT_RATE_LIMIT_LIMIT = 60;
export const DEFAULT_RATE_LIMIT_NAME = 'default';

export interface XNestRateLimitRedisStoreOptions {
  /** Selects the Redis-protocol store (also usable with Valkey). */
  readonly type: 'redis';
  /** Redis/Valkey connection URL. Defaults to the store's own default. */
  readonly url?: string;
  /** Preconfigured ioredis-compatible client; takes precedence over `url`. */
  readonly client?: unknown;
}

export type XNestRateLimitStoreOptions = XNestRateLimitRedisStoreOptions;

export interface XNestRateLimitOptions {
  /** Enable rate limiting. Defaults to true. */
  readonly enabled?: boolean;
  /** Explicit disable switch. Defaults to false. */
  readonly disabled?: boolean;
  /** Register the throttler module globally. Defaults to true. */
  readonly isGlobal?: boolean;
  /** Default throttler name. Defaults to `default`. */
  readonly name?: string;
  /** Time window in milliseconds. Defaults to 60000. */
  readonly ttl?: number;
  /** Maximum requests per window. Defaults to 60. */
  readonly limit?: number;
  /** Full throttler definitions. When set, defaults are not injected. */
  readonly throttlers?: readonly ThrottlerOptions[];
  /** Optional distributed store. Omit to keep throttler's in-memory storage. */
  readonly store?: XNestRateLimitStoreOptions;
}

export interface XNestRateLimitModuleAsyncOptions extends Pick<
  ModuleMetadata,
  'imports'
> {
  readonly isGlobal?: boolean;
  readonly inject?: readonly InjectionToken[];
  readonly useFactory: (
    ...args: unknown[]
  ) => XNestRateLimitOptions | Promise<XNestRateLimitOptions>;
}

export interface ResolvedRateLimitOptions {
  readonly enabled: boolean;
  readonly isGlobal: boolean;
  readonly throttlers: readonly ThrottlerOptions[];
  readonly store?: XNestRateLimitStoreOptions;
}

function assertPositiveInteger(value: unknown, name: string): number {
  if (!Number.isInteger(value) || (value as number) <= 0) {
    throw new TypeError(`${name} must be a positive integer.`);
  }
  return value as number;
}

function assertThrottlers(
  value: readonly ThrottlerOptions[] | undefined,
): readonly ThrottlerOptions[] | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!Array.isArray(value) || value.length === 0) {
    throw new TypeError('throttlers must be a non-empty array.');
  }
  return value;
}

function assertStore(
  value: XNestRateLimitStoreOptions | undefined,
): XNestRateLimitStoreOptions | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value.type !== 'redis') {
    throw new TypeError('Rate-limit store type must be "redis".');
  }
  if (value.url !== undefined && typeof value.url !== 'string') {
    throw new TypeError('Rate-limit store url must be a string.');
  }
  if (
    value.client !== undefined &&
    (typeof value.client !== 'object' || value.client === null)
  ) {
    throw new TypeError('Rate-limit store client must be an object.');
  }
  if (value.url !== undefined && value.client !== undefined) {
    throw new TypeError(
      'Rate-limit store accepts either url or client, not both.',
    );
  }

  return {
    type: 'redis',
    ...(value.url !== undefined ? { url: value.url } : {}),
    ...(value.client !== undefined ? { client: value.client } : {}),
  };
}

function withStore(
  options: {
    readonly enabled: boolean;
    readonly isGlobal: boolean;
    readonly throttlers: readonly ThrottlerOptions[];
  },
  store: XNestRateLimitStoreOptions | undefined,
): ResolvedRateLimitOptions {
  return {
    ...options,
    ...(store ? { store } : {}),
  };
}

export function resolveRateLimitOptions(
  options: XNestRateLimitOptions = {},
): ResolvedRateLimitOptions {
  const enabled = options.enabled !== false && options.disabled !== true;
  const isGlobal = options.isGlobal ?? true;
  const throttlers = assertThrottlers(options.throttlers);
  const store = assertStore(options.store);

  if (throttlers) {
    return withStore({ enabled, isGlobal, throttlers: [...throttlers] }, store);
  }

  const ttl = assertPositiveInteger(
    options.ttl ?? DEFAULT_RATE_LIMIT_TTL_MS,
    'ttl',
  );
  const limit = assertPositiveInteger(
    options.limit ?? DEFAULT_RATE_LIMIT_LIMIT,
    'limit',
  );
  const name = options.name?.trim() || DEFAULT_RATE_LIMIT_NAME;

  return withStore(
    { enabled, isGlobal, throttlers: [{ name, ttl, limit }] },
    store,
  );
}

export function toThrottlerModuleOptions(
  options: ResolvedRateLimitOptions,
  storage?: ThrottlerStorage,
): ThrottlerModuleOptions {
  return {
    ...(storage ? { storage } : {}),
    throttlers: [...options.throttlers],
  };
}
