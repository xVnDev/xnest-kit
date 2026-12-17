import { Module } from '@nestjs/common';
import type { DynamicModule } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import type {
  ThrottlerAsyncOptions,
  ThrottlerModuleOptions,
  ThrottlerStorage,
} from '@nestjs/throttler';

import type {
  ResolvedRateLimitOptions,
  XNestRateLimitModuleAsyncOptions,
  XNestRateLimitOptions,
  XNestRateLimitStoreOptions,
} from './rate-limit.options.js';
import {
  resolveRateLimitOptions,
  toThrottlerModuleOptions,
} from './rate-limit.options.js';

const REDIS_STORAGE_PACKAGE = '@nest-lab/throttler-storage-redis';

type RedisStorageConstructor = new (...args: any[]) => ThrottlerStorage;

export interface RedisStorageModule {
  readonly ThrottlerStorageRedisService?: RedisStorageConstructor;
  readonly default?: {
    readonly ThrottlerStorageRedisService?: RedisStorageConstructor;
  };
}

export async function loadOptionalRedisStorage(
  specifier: string = REDIS_STORAGE_PACKAGE,
): Promise<RedisStorageModule> {
  try {
    return (await import(specifier)) as RedisStorageModule;
  } catch (error) {
    throw new Error(
      'Redis-backed rate limiting requires the optional peer packages ' +
        `"${REDIS_STORAGE_PACKAGE}" and "ioredis". ` +
        'Install both to use store: { type: "redis" }.',
      { cause: error },
    );
  }
}

export async function createRateLimitStorage(
  store: XNestRateLimitStoreOptions | undefined,
  loadModule: (
    specifier: string,
  ) => Promise<RedisStorageModule> = loadOptionalRedisStorage,
): Promise<ThrottlerStorage | undefined> {
  if (!store) {
    return undefined;
  }

  const loaded = await loadModule(REDIS_STORAGE_PACKAGE);
  const Service =
    loaded.ThrottlerStorageRedisService ??
    loaded.default?.ThrottlerStorageRedisService;
  if (typeof Service !== 'function') {
    throw new TypeError(
      `${REDIS_STORAGE_PACKAGE} did not export ThrottlerStorageRedisService.`,
    );
  }

  const args: any[] =
    store.client !== undefined
      ? [store.client]
      : store.url !== undefined
        ? [store.url]
        : [];
  return new Service(...args);
}

async function createThrottlerOptions(
  resolved: ResolvedRateLimitOptions,
): Promise<ThrottlerModuleOptions> {
  const storage = await createRateLimitStorage(resolved.store);
  return toThrottlerModuleOptions(resolved, storage);
}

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

    const throttlerModule = ThrottlerModule.forRootAsync({
      useFactory: async () => createThrottlerOptions(resolved),
    } satisfies ThrottlerAsyncOptions);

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
        return createThrottlerOptions(resolved);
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
