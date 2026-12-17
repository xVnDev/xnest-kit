import type {
  CorsOptions,
  CsrfProtectionOptions,
  DynamicModule,
  INestApplication,
  ShutdownHooksOptions,
} from '@nestjs/common';
import type { AbstractHttpAdapter, IEntryNestModule } from '@nestjs/core';
import { NestFactory } from '@nestjs/core';

import { setupSecurityHeaders } from '../security-headers/index.js';
import type {
  ResolvedBootstrapOptions,
  XNestBootstrapContext,
  XNestBootstrapOptions,
  XNestBootstrapStep,
} from './bootstrap.options.js';
import {
  orderBootstrapSteps,
  resolveBootstrapOptions,
} from './bootstrap.options.js';
import { XNEST_BOOTSTRAP_OPTIONS, XNEST_BOOTSTRAP_STEPS } from './tokens.js';

function builtinSteps<
  TApp extends INestApplication = INestApplication,
>(): readonly XNestBootstrapStep<TApp>[] {
  return [
    {
      name: 'securityHeaders',
      phase: 'securityHeaders',
      setup: (app, context) => {
        if (context.options.securityHeaders === false) {
          return;
        }
        setupSecurityHeaders(app, context.options.securityHeaders);
      },
    },
    {
      name: 'cors',
      phase: 'cors',
      setup: (app, context) => {
        const cors = context.options.cors;
        if (cors) {
          app.enableCors(cors as CorsOptions);
        }
      },
    },
    {
      name: 'csrf',
      phase: 'csrf',
      setup: (app, context) => {
        const csrf = context.options.csrf;
        if (!csrf?.enabled) {
          return;
        }
        app.enableCsrfProtection({
          ...(csrf.trustedOrigins
            ? { trustedOrigins: [...csrf.trustedOrigins] }
            : {}),
          ...(csrf.exclude ? { exclude: csrf.exclude } : {}),
        } as CsrfProtectionOptions);
      },
    },
    {
      name: 'pipes',
      phase: 'pipes',
      setup: (app, context) => {
        if (context.options.pipes.length > 0) {
          app.useGlobalPipes(...context.options.pipes);
        }
      },
    },
    {
      name: 'filters',
      phase: 'filters',
      setup: (app, context) => {
        if (context.options.filters.length > 0) {
          app.useGlobalFilters(...context.options.filters);
        }
      },
    },
    {
      name: 'interceptors',
      phase: 'interceptors',
      setup: (app, context) => {
        if (context.options.interceptors.length > 0) {
          app.useGlobalInterceptors(...context.options.interceptors);
        }
      },
    },
    {
      name: 'swagger',
      phase: 'swagger',
      setup: async (app, context) => {
        const swagger = context.options.swagger;
        if (!swagger?.enabled) {
          return;
        }
        const { setupOpenApi } = await import('../swagger/index.js');
        await setupOpenApi(app, swagger);
      },
    },
    {
      name: 'shutdownHooks',
      phase: 'shutdownHooks',
      setup: (app, context) => {
        const hooks = context.options.shutdownHooks;
        if (!hooks) {
          return;
        }
        if (Array.isArray(hooks)) {
          app.enableShutdownHooks([...hooks]);
        } else if (typeof hooks === 'object') {
          app.enableShutdownHooks(undefined, hooks as ShutdownHooksOptions);
        } else {
          app.enableShutdownHooks();
        }
      },
    },
  ];
}

function createEntryModule<TApp extends INestApplication>(
  options: ResolvedBootstrapOptions<TApp>,
): IEntryNestModule {
  if (options.imports.length === 0) {
    if (!options.module) {
      throw new TypeError(
        'bootstrapXNestApp requires an app, entry module, or imports.',
      );
    }
    return options.module;
  }

  return {
    imports: [
      ...(options.module ? [options.module] : []),
      ...options.imports,
    ] as DynamicModule[],
  };
}

/** Create an app and apply MVP setup helpers in a deterministic order. */
export async function bootstrapXNestApp<
  TApp extends INestApplication = INestApplication,
>(options: XNestBootstrapOptions<TApp> = {}): Promise<TApp> {
  const resolved = resolveBootstrapOptions(options);
  const entry = options.app ? undefined : createEntryModule(resolved);

  const app = options.app
    ? options.app
    : resolved.adapter
      ? await NestFactory.create<TApp>(
          entry as IEntryNestModule,
          resolved.adapter as AbstractHttpAdapter,
          resolved.appOptions,
        )
      : await NestFactory.create<TApp>(
          entry as IEntryNestModule,
          resolved.appOptions,
        );

  const context: XNestBootstrapContext<TApp> = {
    app,
    options: resolved,
    tokens: {
      options: XNEST_BOOTSTRAP_OPTIONS,
      steps: XNEST_BOOTSTRAP_STEPS,
    },
  };

  for (const step of orderBootstrapSteps([
    ...builtinSteps<TApp>(),
    ...resolved.steps,
  ])) {
    await step.setup(app, context);
  }

  if (resolved.listen) {
    await app.listen(resolved.port);
  }

  return app;
}
