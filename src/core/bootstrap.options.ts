import type {
  CorsOptions,
  CorsOptionsDelegate,
  ExceptionFilter,
  INestApplication,
  NestApplicationOptions,
  NestInterceptor,
  PipeTransform,
  ShutdownHooksOptions,
} from '@nestjs/common';
import type { AbstractHttpAdapter, IEntryNestModule } from '@nestjs/core';

import type { XNestSecurityHeadersOptions } from '../security-headers/index.js';
import type { XNestOpenApiOptions } from '../swagger/index.js';
import {
  isXNestSetupPhase,
  type XNestSetupPhase,
  XNEST_BOOTSTRAP_OPTIONS,
  XNEST_BOOTSTRAP_STEPS,
  XNEST_SETUP_ORDER,
} from './tokens.js';

export const DEFAULT_BOOTSTRAP_PORT = 3000;

export type BootstrapCsrfRoute =
  string | { path: string; method: number; version?: string | string[] };

export interface XNestBootstrapCsrfOptions {
  /** Enable Nest's built-in CSRF protection. */
  readonly enabled?: boolean;
  /** Explicit disable switch. */
  readonly disabled?: boolean;
  /** Origins trusted for cross-origin, state-changing requests. */
  readonly trustedOrigins?: readonly string[];
  /** Routes or predicate excluded from CSRF protection. */
  readonly exclude?:
    readonly BootstrapCsrfRoute[] | ((request: unknown) => boolean);
}

export interface ResolvedBootstrapCsrfOptions {
  readonly enabled: boolean;
  readonly trustedOrigins?: readonly string[];
  readonly exclude?:
    readonly BootstrapCsrfRoute[] | ((request: unknown) => boolean);
}

export interface XNestBootstrapContext<
  TApp extends INestApplication = INestApplication,
> {
  readonly app: TApp;
  readonly options: ResolvedBootstrapOptions<TApp>;
  readonly tokens: {
    readonly options: typeof XNEST_BOOTSTRAP_OPTIONS;
    readonly steps: typeof XNEST_BOOTSTRAP_STEPS;
  };
}

export interface XNestBootstrapStep<
  TApp extends INestApplication = INestApplication,
> {
  readonly name: string;
  readonly phase?: XNestSetupPhase;
  readonly setup: (
    app: TApp,
    context: XNestBootstrapContext<TApp>,
  ) => void | Promise<void>;
}

export interface OrderedBootstrapStep<
  TApp extends INestApplication = INestApplication,
> extends XNestBootstrapStep<TApp> {
  readonly phase: XNestSetupPhase;
  readonly sequence: number;
}

export interface XNestBootstrapOptions<
  TApp extends INestApplication = INestApplication,
> {
  /** Existing app; when supplied, `NestFactory.create` is skipped. */
  readonly app?: TApp;
  /** Entry module used to create the app. */
  readonly module?: IEntryNestModule;
  /** Additional modules imported by a generated root module. */
  readonly imports?: readonly IEntryNestModule[];
  /** HTTP adapter passed to `NestFactory.create`. */
  readonly adapter?: AbstractHttpAdapter;
  /** Nest application options passed to `NestFactory.create`. */
  readonly appOptions?: NestApplicationOptions;
  /** Port used by `listen`; defaults to 3000. */
  readonly port?: string | number;
  /** Call `listen` after setup; defaults to true. */
  readonly listen?: boolean;
  /** Security headers; enabled by default, disable with `false`. */
  readonly securityHeaders?: XNestSecurityHeadersOptions | false;
  /** Explicit CORS config; wildcard CORS via `true` is rejected. */
  readonly cors?: CorsOptions | CorsOptionsDelegate<unknown> | false;
  /** Nest built-in CSRF protection; opt-in. */
  readonly csrf?: XNestBootstrapCsrfOptions | false;
  /** Global pipes applied in the configured order. */
  readonly pipes?: readonly PipeTransform[];
  /** Global exception filters applied in the configured order. */
  readonly filters?: readonly ExceptionFilter[];
  /** Global interceptors applied in the configured order. */
  readonly interceptors?: readonly NestInterceptor[];
  /** OpenAPI/Swagger setup; opt-in. */
  readonly swagger?: XNestOpenApiOptions | false;
  /** Shutdown hooks; opt-in. */
  readonly shutdownHooks?: boolean | readonly string[] | ShutdownHooksOptions;
  /** Custom setup steps merged into the canonical phase order. */
  readonly steps?: readonly XNestBootstrapStep<TApp>[];
}

export interface ResolvedBootstrapOptions<
  TApp extends INestApplication = INestApplication,
> {
  readonly module?: IEntryNestModule;
  readonly imports: readonly IEntryNestModule[];
  readonly adapter?: AbstractHttpAdapter;
  readonly appOptions?: NestApplicationOptions;
  readonly port: string | number;
  readonly listen: boolean;
  readonly securityHeaders: false | XNestSecurityHeadersOptions;
  readonly cors?: CorsOptions | CorsOptionsDelegate<unknown>;
  readonly csrf?: ResolvedBootstrapCsrfOptions;
  readonly pipes: readonly PipeTransform[];
  readonly filters: readonly ExceptionFilter[];
  readonly interceptors: readonly NestInterceptor[];
  readonly swagger?: XNestOpenApiOptions;
  readonly shutdownHooks: boolean | readonly string[] | ShutdownHooksOptions;
  readonly steps: readonly OrderedBootstrapStep<TApp>[];
}

function isCsrfRoute(value: unknown): value is BootstrapCsrfRoute {
  if (typeof value === 'string') {
    return true;
  }
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const route = value as Record<string, unknown>;
  return typeof route.path === 'string' && typeof route.method === 'number';
}

function resolveCsrf(
  value: XNestBootstrapCsrfOptions | false | undefined,
): ResolvedBootstrapCsrfOptions | undefined {
  if (value === undefined || value === false) {
    return undefined;
  }

  const supported = new Set([
    'enabled',
    'disabled',
    'trustedOrigins',
    'exclude',
  ]);
  const unsupported = Object.keys(value).filter((key) => !supported.has(key));
  if (unsupported.length > 0) {
    throw new TypeError(
      `Unsupported bootstrap CSRF options: ${unsupported.join(', ')}`,
    );
  }
  if (
    value.trustedOrigins !== undefined &&
    (!Array.isArray(value.trustedOrigins) ||
      value.trustedOrigins.some((origin) => typeof origin !== 'string'))
  ) {
    throw new TypeError('Bootstrap CSRF trustedOrigins must be strings.');
  }
  if (value.exclude !== undefined) {
    if (typeof value.exclude === 'function') {
      // Predicate exclusions are supported as-is.
    } else if (
      !Array.isArray(value.exclude) ||
      value.exclude.some((route) => !isCsrfRoute(route))
    ) {
      throw new TypeError(
        'Bootstrap CSRF exclude must be routes or a predicate.',
      );
    }
  }

  return {
    enabled: value.enabled !== false && value.disabled !== true,
    ...(value.trustedOrigins
      ? { trustedOrigins: [...value.trustedOrigins] }
      : {}),
    ...(value.exclude
      ? {
          exclude:
            typeof value.exclude === 'function'
              ? value.exclude
              : [...value.exclude],
        }
      : {}),
  };
}

/** Sort setup steps by canonical phase, then name, then registration order. */
export function orderBootstrapSteps<
  TApp extends INestApplication = INestApplication,
>(
  steps: readonly XNestBootstrapStep<TApp>[],
): readonly OrderedBootstrapStep<TApp>[] {
  const ranks = new Map<XNestSetupPhase, number>(
    XNEST_SETUP_ORDER.map((phase, index) => [phase, index]),
  );
  const seen = new Set<string>();

  return steps
    .map((step, sequence) => {
      const phase = step.phase ?? 'custom';
      const key = `${phase}:${step.name}`;
      if (seen.has(key)) {
        throw new TypeError(`Duplicate bootstrap setup step: ${key}`);
      }
      seen.add(key);
      return { ...step, phase, sequence };
    })
    .sort((left, right) => {
      const phaseDelta =
        (ranks.get(left.phase) ?? 0) - (ranks.get(right.phase) ?? 0);
      if (phaseDelta !== 0) {
        return phaseDelta;
      }
      return (
        left.name.localeCompare(right.name) || left.sequence - right.sequence
      );
    });
}

export function resolveBootstrapOptions<
  TApp extends INestApplication = INestApplication,
>(options: XNestBootstrapOptions<TApp> = {}): ResolvedBootstrapOptions<TApp> {
  if ((options.cors as unknown) === true) {
    throw new TypeError('Bootstrap CORS must not enable wildcard origins.');
  }
  if (options.shutdownHooks === null) {
    throw new TypeError('Bootstrap shutdownHooks cannot be null.');
  }
  for (const step of options.steps ?? []) {
    if (step.phase !== undefined && !isXNestSetupPhase(step.phase)) {
      throw new TypeError(
        `Unknown bootstrap setup phase: ${String(step.phase)}`,
      );
    }
  }
  const csrf = resolveCsrf(options.csrf);

  return {
    ...(options.module ? { module: options.module } : {}),
    imports: [...(options.imports ?? [])],
    ...(options.adapter ? { adapter: options.adapter } : {}),
    ...(options.appOptions ? { appOptions: options.appOptions } : {}),
    port: options.port ?? DEFAULT_BOOTSTRAP_PORT,
    listen: options.listen ?? true,
    securityHeaders:
      options.securityHeaders === false
        ? false
        : (options.securityHeaders ?? {}),
    ...(options.cors ? { cors: options.cors } : {}),
    ...(csrf ? { csrf } : {}),
    pipes: [...(options.pipes ?? [])],
    filters: [...(options.filters ?? [])],
    interceptors: [...(options.interceptors ?? [])],
    ...(options.swagger ? { swagger: options.swagger } : {}),
    shutdownHooks: options.shutdownHooks ?? false,
    steps: orderBootstrapSteps(options.steps ?? []),
  };
}
