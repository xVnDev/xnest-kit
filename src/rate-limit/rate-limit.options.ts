import type { InjectionToken, ModuleMetadata } from '@nestjs/common';
import type {
  ThrottlerModuleOptions,
  ThrottlerOptions,
} from '@nestjs/throttler';

export const DEFAULT_RATE_LIMIT_TTL_MS = 60_000;
export const DEFAULT_RATE_LIMIT_LIMIT = 60;
export const DEFAULT_RATE_LIMIT_NAME = 'default';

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

export function resolveRateLimitOptions(
  options: XNestRateLimitOptions = {},
): ResolvedRateLimitOptions {
  const enabled = options.enabled !== false && options.disabled !== true;
  const isGlobal = options.isGlobal ?? true;
  const throttlers = assertThrottlers(options.throttlers);

  if (throttlers) {
    return { enabled, isGlobal, throttlers: [...throttlers] };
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

  return {
    enabled,
    isGlobal,
    throttlers: [{ name, ttl, limit }],
  };
}

export function toThrottlerModuleOptions(
  options: ResolvedRateLimitOptions,
): ThrottlerModuleOptions {
  return {
    throttlers: [...options.throttlers],
  };
}
