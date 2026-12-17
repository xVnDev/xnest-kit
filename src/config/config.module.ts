import { Inject, Injectable, Module } from '@nestjs/common';
import type { DynamicModule } from '@nestjs/common';
import type { z } from 'zod';

import type {
  XNestConfigModuleAsyncOptions,
  XNestConfigModuleOptions,
} from './config.types.js';
import { validateEnvOptions } from './env.validator.js';

/** DI token for the validated configuration object. */
export const XNEST_CONFIG = Symbol('XNEST_CONFIG');

/** Typed accessor for the validated environment object. */
@Injectable()
export class XNestConfigService<
  TConfig extends object = Record<string, unknown>,
> {
  constructor(@Inject(XNEST_CONFIG) private readonly config: TConfig) {}

  get<Key extends keyof TConfig>(key: Key): TConfig[Key] {
    return this.config[key];
  }

  get all(): Readonly<TConfig> {
    return this.config;
  }
}

/**
 * Registers validated configuration in the Nest DI container.
 * Validation happens only when this module is registered.
 */
@Module({})
export class XNestConfigModule {
  static forRoot<T extends z.ZodType>(
    options: XNestConfigModuleOptions<T>,
  ): DynamicModule {
    return {
      module: XNestConfigModule,
      global: options.isGlobal ?? false,
      providers: [
        { provide: XNEST_CONFIG, useValue: validateEnvOptions(options) },
        XNestConfigService,
      ],
      exports: [XNEST_CONFIG, XNestConfigService],
    };
  }

  static forRootAsync<T extends z.ZodType>(
    options: XNestConfigModuleAsyncOptions<T>,
  ): DynamicModule {
    return {
      module: XNestConfigModule,
      global: options.isGlobal ?? false,
      imports: options.imports ?? [],
      providers: [
        {
          provide: XNEST_CONFIG,
          useFactory: async (...args: unknown[]) =>
            validateEnvOptions(await options.useFactory(...args)),
          inject: options.inject ?? [],
        },
        XNestConfigService,
      ],
      exports: [XNEST_CONFIG, XNestConfigService],
    };
  }
}
