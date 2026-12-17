import type {
  ExceptionFilter,
  INestApplication,
  NestApplicationOptions,
  NestInterceptor,
  PipeTransform,
  ShutdownHooksOptions,
} from '@nestjs/common';
import type { AbstractHttpAdapter, IEntryNestModule } from '@nestjs/core';

import type { SecurityOptions } from '../security/index.js';
import { resolveSecurityConfig } from '../security/security.config.js';
import type { SwaggerOptions } from '../swagger/index.js';
import {
  isXNestSetupPhase,
  type XNestSetupPhase,
  XNEST_BOOTSTRAP_OPTIONS,
  XNEST_BOOTSTRAP_STEPS,
  XNEST_SETUP_ORDER,
} from './tokens.js';

export const DEFAULT_BOOTSTRAP_PORT = 3000;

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
  /** Security headers, CORS and CSRF; headers and CORS are on by default. */
  readonly security?: Partial<SecurityOptions> | false;
  /** Global pipes applied in the configured order. */
  readonly pipes?: readonly PipeTransform[];
  /** Global exception filters applied in the configured order. */
  readonly filters?: readonly ExceptionFilter[];
  /** Global interceptors applied in the configured order. */
  readonly interceptors?: readonly NestInterceptor[];
  /** OpenAPI/Swagger setup; opt-in. */
  readonly swagger?: SwaggerOptions | false;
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
  readonly security: false | SecurityOptions;
  readonly pipes: readonly PipeTransform[];
  readonly filters: readonly ExceptionFilter[];
  readonly interceptors: readonly NestInterceptor[];
  readonly swagger?: SwaggerOptions;
  readonly shutdownHooks: boolean | readonly string[] | ShutdownHooksOptions;
  readonly steps: readonly OrderedBootstrapStep<TApp>[];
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
  return {
    ...(options.module ? { module: options.module } : {}),
    imports: [...(options.imports ?? [])],
    ...(options.adapter ? { adapter: options.adapter } : {}),
    ...(options.appOptions ? { appOptions: options.appOptions } : {}),
    port: options.port ?? DEFAULT_BOOTSTRAP_PORT,
    listen: options.listen ?? true,
    security:
      options.security === false
        ? false
        : resolveSecurityConfig(options.security ?? {}),
    pipes: [...(options.pipes ?? [])],
    filters: [...(options.filters ?? [])],
    interceptors: [...(options.interceptors ?? [])],
    ...(options.swagger ? { swagger: options.swagger } : {}),
    shutdownHooks: options.shutdownHooks ?? false,
    steps: orderBootstrapSteps(options.steps ?? []),
  };
}
