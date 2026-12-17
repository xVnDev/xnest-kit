import { Module } from '@nestjs/common';
import type { DynamicModule } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import type { ThrottlerAsyncOptions } from '@nestjs/throttler';

import type {
  XNestRateLimitModuleAsyncOptions,
  XNestRateLimitOptions,
} from './rate-limit.options.js';
import {
  resolveRateLimitOptions,
  toThrottlerModuleOptions,
} from './rate-limit.options.js';

function createDisabledModule(isGlobal: boolean): DynamicModule {
  return {
    module: XNestRateLimitModule,
    global: isGlobal,
    imports: [],
    exports: [],
  };
}

@Module({})
export class XNestRateLimitModule {
  static forRoot(options: XNestRateLimitOptions = {}): DynamicModule {
    const resolved = resolveRateLimitOptions(options);
    if (!resolved.enabled) {
      return createDisabledModule(resolved.isGlobal);
    }

    const throttlerModule = ThrottlerModule.forRoot(
      toThrottlerModuleOptions(resolved),
    );

    return {
      module: XNestRateLimitModule,
      global: resolved.isGlobal,
      imports: [throttlerModule],
      exports: [ThrottlerModule],
    };
  }

  static forRootAsync(
    options: XNestRateLimitModuleAsyncOptions,
  ): DynamicModule {
    const isGlobal = options.isGlobal ?? true;

    const throttlerModule = ThrottlerModule.forRootAsync({
      imports: options.imports ?? [],
      inject: (options.inject ?? []) as any[],
      useFactory: async (...args: unknown[]) => {
        const resolved = resolveRateLimitOptions(
          await options.useFactory(...args),
        );
        if (!resolved.enabled) {
          return { throttlers: [] };
        }
        return toThrottlerModuleOptions(resolved);
      },
    } satisfies ThrottlerAsyncOptions);

    return {
      module: XNestRateLimitModule,
      global: isGlobal,
      imports: [throttlerModule],
      exports: [ThrottlerModule],
    };
  }
}
