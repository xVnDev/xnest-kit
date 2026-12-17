import type { CsrfProtectionOptions } from '@nestjs/common';

export type CsrfRoute =
  string | { path: string; method: number; version?: string | string[] };

export interface XNestCsrfOptions {
  /** Enable Nest's built-in CSRF protection. Defaults to true. */
  readonly enabled?: boolean;
  /** Explicit disable switch. Defaults to false. */
  readonly disabled?: boolean;
  /** Origins trusted for cross-origin, state-changing requests. */
  readonly trustedOrigins?: readonly string[];
  /** Routes/predicate excluded from CSRF protection. */
  readonly exclude?: readonly CsrfRoute[] | ((request: unknown) => boolean);
}

export interface ResolvedCsrfOptions {
  readonly enabled: boolean;
  readonly csrf: CsrfProtectionOptions;
}

function isRouteInfo(value: unknown): value is Exclude<CsrfRoute, string> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const route = value as Record<string, unknown>;
  return typeof route.path === 'string' && typeof route.method === 'number';
}

function isRoute(value: unknown): value is CsrfRoute {
  return typeof value === 'string' || isRouteInfo(value);
}

function assertTrustedOrigins(
  value: readonly string[] | undefined,
): readonly string[] | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (
    !Array.isArray(value) ||
    value.some((origin) => typeof origin !== 'string')
  ) {
    throw new TypeError('CSRF trustedOrigins must be an array of strings.');
  }
  return value;
}

function assertExclude(
  value: XNestCsrfOptions['exclude'],
): ResolvedCsrfOptions['csrf']['exclude'] {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === 'function') {
    return value as NonNullable<CsrfProtectionOptions['exclude']> &
      ((request: unknown) => boolean);
  }
  if (!Array.isArray(value) || value.some((route) => !isRoute(route))) {
    throw new TypeError(
      'CSRF exclude must be an array of route strings/RouteInfo objects or a predicate.',
    );
  }
  return [...value] as NonNullable<CsrfProtectionOptions['exclude']>;
}

export function resolveCsrfOptions(
  options: XNestCsrfOptions = {},
): ResolvedCsrfOptions {
  const trustedOrigins = assertTrustedOrigins(options.trustedOrigins);
  const exclude = assertExclude(options.exclude);

  return {
    enabled: options.enabled !== false && options.disabled !== true,
    csrf: {
      ...(trustedOrigins ? { trustedOrigins: [...trustedOrigins] } : {}),
      ...(exclude ? { exclude } : {}),
    },
  };
}
