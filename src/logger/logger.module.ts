import { Inject, Injectable, Module } from '@nestjs/common';
import type {
  DynamicModule,
  InjectionToken,
  MiddlewareConsumer,
  NestMiddleware,
  NestModule,
  Provider,
} from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Logger } from 'pino';

import type { ResolvedLoggerOptions } from './logger.options.js';
import {
  resolveLoggerOptions,
  type XNestLoggerOptions,
} from './logger.options.js';
import {
  createHttpLoggingMiddleware,
  createPinoLogger,
  XNEST_LOGGER,
  XNEST_LOGGER_RESOLVED_OPTIONS,
  XNestLoggerService,
} from './logger.service.js';
import {
  createRequestContextMiddleware,
  resolveRequestId,
} from './request-context.js';

export const XNEST_LOGGER_OPTIONS = Symbol('XNEST_LOGGER_OPTIONS');
export { XNEST_LOGGER, XNEST_LOGGER_RESOLVED_OPTIONS };

export interface XNestLoggerModuleOptions extends XNestLoggerOptions {
  /** Register the module globally, like `ConfigModule.forRoot`. */
  readonly isGlobal?: boolean;
}

export interface XNestLoggerModuleAsyncOptions {
  readonly useFactory: (
    ...args: unknown[]
  ) => XNestLoggerModuleOptions | Promise<XNestLoggerModuleOptions>;
  readonly inject?: InjectionToken[];
  readonly imports?: DynamicModule['imports'];
  readonly isGlobal?: boolean;
}

@Injectable()
export class XNestLoggerMiddleware implements NestMiddleware {
  private readonly options: ResolvedLoggerOptions;
  private readonly httpMiddleware: (
    request: IncomingMessage,
    response: ServerResponse,
    next?: () => void,
  ) => void;

  constructor(
    @Inject(XNEST_LOGGER_RESOLVED_OPTIONS) options: ResolvedLoggerOptions,
    @Inject(XNEST_LOGGER) logger: Logger,
  ) {
    this.options = options;
    this.httpMiddleware = createHttpLoggingMiddleware(logger, options);
  }

  use(
    request: IncomingMessage,
    response: ServerResponse,
    next: () => void,
  ): void {
    createRequestContextMiddleware({
      requestIdHeader: this.options.requestIdHeader,
    })(request, response, () => {
      resolveRequestId(request, this.options.requestIdHeader);
      this.httpMiddleware(request, response, next);
    });
  }
}

function createLoggerProviders(
  optionsProvider: Provider,
  resolvedOptionsProvider: Provider,
): Provider[] {
  return [
    optionsProvider,
    resolvedOptionsProvider,
    {
      provide: XNEST_LOGGER,
      useFactory: (options: ResolvedLoggerOptions) => createPinoLogger(options),
      inject: [XNEST_LOGGER_RESOLVED_OPTIONS],
    },
    XNestLoggerMiddleware,
    XNestLoggerService,
  ];
}

const resolvedOptionsProvider: Provider = {
  provide: XNEST_LOGGER_RESOLVED_OPTIONS,
  useFactory: (options: XNestLoggerOptions) => resolveLoggerOptions(options),
  inject: [XNEST_LOGGER_OPTIONS],
};

const sharedExports = [
  XNEST_LOGGER_OPTIONS,
  XNEST_LOGGER_RESOLVED_OPTIONS,
  XNEST_LOGGER,
  XNestLoggerService,
];

@Module({})
export class XNestLoggerModule implements NestModule {
  static forRoot(options: XNestLoggerModuleOptions = {}): DynamicModule {
    return {
      module: XNestLoggerModule,
      global: options.isGlobal ?? false,
      providers: createLoggerProviders(
        { provide: XNEST_LOGGER_OPTIONS, useValue: options },
        resolvedOptionsProvider,
      ),
      exports: sharedExports,
    };
  }

  static forRootAsync(options: XNestLoggerModuleAsyncOptions): DynamicModule {
    return {
      module: XNestLoggerModule,
      global: options.isGlobal ?? false,
      imports: options.imports ?? [],
      providers: createLoggerProviders(
        {
          provide: XNEST_LOGGER_OPTIONS,
          useFactory: options.useFactory,
          inject: options.inject ?? [],
        },
        resolvedOptionsProvider,
      ),
      exports: sharedExports,
    };
  }

  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(XNestLoggerMiddleware).forRoutes('*');
  }
}
