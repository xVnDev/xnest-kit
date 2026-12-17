import 'reflect-metadata';

import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_RATE_LIMIT_LIMIT,
  DEFAULT_RATE_LIMIT_NAME,
  DEFAULT_RATE_LIMIT_TTL_MS,
  resolveRateLimitOptions,
  toThrottlerModuleOptions,
} from './rate-limit.options.js';
import {
  createRateLimitStorage,
  loadOptionalRedisStorage,
  type RedisStorageModule,
  XNestRateLimitModule,
} from './rate-limit.module.js';

@Controller()
class LimitedController {
  @Get('ping')
  ping(): object {
    return { ok: true };
  }
}

class FakeRedisStorage {
  constructor(readonly connection?: unknown) {}

  async increment(): Promise<{
    totalHits: number;
    timeToExpire: number;
    isBlocked: boolean;
    timeToBlockExpire: number;
  }> {
    return {
      totalHits: 1,
      timeToExpire: 0,
      isBlocked: false,
      timeToBlockExpire: 0,
    };
  }
}

function fakeLoader(
  module: RedisStorageModule = {
    ThrottlerStorageRedisService: FakeRedisStorage as never,
  },
) {
  return vi.fn(async () => module);
}

describe('rate limit options', () => {
  it('uses safe in-memory defaults', () => {
    expect(resolveRateLimitOptions()).toEqual({
      enabled: true,
      isGlobal: true,
      throttlers: [
        {
          name: DEFAULT_RATE_LIMIT_NAME,
          ttl: DEFAULT_RATE_LIMIT_TTL_MS,
          limit: DEFAULT_RATE_LIMIT_LIMIT,
        },
      ],
    });
  });

  it('maps custom limits and throttler definitions', () => {
    expect(
      resolveRateLimitOptions({ name: 'api', ttl: 1000, limit: 2 }),
    ).toEqual({
      enabled: true,
      isGlobal: true,
      throttlers: [{ name: 'api', ttl: 1000, limit: 2 }],
    });

    const throttlers = [{ name: 'short', ttl: 1000, limit: 1 }];
    expect(resolveRateLimitOptions({ throttlers, isGlobal: false })).toEqual({
      enabled: true,
      isGlobal: false,
      throttlers,
    });
  });

  it('can be disabled and validates invalid values', () => {
    expect(resolveRateLimitOptions({ enabled: false }).enabled).toBe(false);
    expect(resolveRateLimitOptions({ disabled: true }).enabled).toBe(false);
    expect(() => resolveRateLimitOptions({ ttl: 0 })).toThrow(/ttl/);
    expect(() => resolveRateLimitOptions({ limit: -1 })).toThrow(/limit/);
    expect(() => resolveRateLimitOptions({ throttlers: [] })).toThrow(
      /throttlers/,
    );
  });

  it('builds throttler module options', () => {
    expect(toThrottlerModuleOptions(resolveRateLimitOptions())).toEqual({
      throttlers: [
        {
          name: DEFAULT_RATE_LIMIT_NAME,
          ttl: DEFAULT_RATE_LIMIT_TTL_MS,
          limit: DEFAULT_RATE_LIMIT_LIMIT,
        },
      ],
    });
  });

  it('normalizes optional redis store settings', () => {
    const client = { connect: vi.fn() };
    expect(
      resolveRateLimitOptions({
        store: { type: 'redis', url: 'redis://cache' },
      }),
    ).toEqual({
      enabled: true,
      isGlobal: true,
      throttlers: [
        {
          name: DEFAULT_RATE_LIMIT_NAME,
          ttl: DEFAULT_RATE_LIMIT_TTL_MS,
          limit: DEFAULT_RATE_LIMIT_LIMIT,
        },
      ],
      store: { type: 'redis', url: 'redis://cache' },
    });
    expect(
      resolveRateLimitOptions({ store: { type: 'redis', client } }).store,
    ).toEqual({ type: 'redis', client });
  });

  it('validates redis store settings', () => {
    expect(() =>
      resolveRateLimitOptions({
        store: { type: 'memory' } as unknown as { type: 'redis' },
      }),
    ).toThrow(/store type/);
    expect(() =>
      resolveRateLimitOptions({
        store: { type: 'redis', url: 42 } as unknown as { type: 'redis' },
      }),
    ).toThrow(/store url/);
    expect(() =>
      resolveRateLimitOptions({
        store: { type: 'redis', client: 'client' } as unknown as {
          type: 'redis';
        },
      }),
    ).toThrow(/store client/);
    expect(() =>
      resolveRateLimitOptions({
        store: {
          type: 'redis',
          url: 'redis://cache',
          client: {},
        },
      }),
    ).toThrow(/either url or client/);
  });

  it('passes a resolved storage into throttler module options', () => {
    const storage = new FakeRedisStorage();
    expect(
      toThrottlerModuleOptions(resolveRateLimitOptions(), storage),
    ).toEqual({
      storage,
      throttlers: [
        {
          name: DEFAULT_RATE_LIMIT_NAME,
          ttl: DEFAULT_RATE_LIMIT_TTL_MS,
          limit: DEFAULT_RATE_LIMIT_LIMIT,
        },
      ],
    });
  });
});

describe('optional redis storage', () => {
  it('is a no-op when no store is configured', async () => {
    const load = fakeLoader();

    expect(await createRateLimitStorage(undefined, load)).toBeUndefined();
    expect(load).not.toHaveBeenCalled();
  });

  it('instantiates the named store from a url, client, or default', async () => {
    const load = fakeLoader();

    const fromUrl = await createRateLimitStorage(
      { type: 'redis', url: 'redis://cache:6379' },
      load,
    );
    expect(fromUrl).toBeInstanceOf(FakeRedisStorage);
    expect((fromUrl as FakeRedisStorage).connection).toBe('redis://cache:6379');

    const client = { connect: vi.fn() };
    const fromClient = await createRateLimitStorage(
      { type: 'redis', client },
      load,
    );
    expect((fromClient as FakeRedisStorage).connection).toBe(client);

    const fromDefault = await createRateLimitStorage({ type: 'redis' }, load);
    expect((fromDefault as FakeRedisStorage).connection).toBeUndefined();
    expect(load).toHaveBeenCalledTimes(3);
    expect(load).toHaveBeenCalledWith('@nest-lab/throttler-storage-redis');
  });

  it('supports the package default export shape', async () => {
    const load = fakeLoader({
      default: { ThrottlerStorageRedisService: FakeRedisStorage as never },
    });

    const storage = await createRateLimitStorage({ type: 'redis' }, load);

    expect(storage).toBeInstanceOf(FakeRedisStorage);
  });

  it('rejects packages that do not export the store', async () => {
    const load = fakeLoader({});

    await expect(
      createRateLimitStorage({ type: 'redis' }, load),
    ).rejects.toThrow(/did not export ThrottlerStorageRedisService/);
  });

  it('explains which optional peers to install when the package is missing', async () => {
    await expect(
      loadOptionalRedisStorage('@xnest-kit/missing-redis-store'),
    ).rejects.toThrow(/optional peer packages.*ioredis/);
  });
});

describe('XNestRateLimitModule', () => {
  it('registers throttler module with safe defaults', async () => {
    @Module({
      imports: [XNestRateLimitModule.forRoot()],
      controllers: [LimitedController],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    })
    class AppModule {}

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const app = moduleRef.createNestApplication();
    await app.init();

    await request(app.getHttpServer()).get('/ping').expect(200);
    await app.close();
  });

  it('supports forRootAsync configuration', async () => {
    @Module({
      imports: [
        XNestRateLimitModule.forRootAsync({
          useFactory: async () => ({ ttl: 60_000, limit: 1, name: 'async' }),
        }),
      ],
      controllers: [LimitedController],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    })
    class AppModule {}

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const app = moduleRef.createNestApplication();
    await app.init();

    await request(app.getHttpServer()).get('/ping').expect(200);
    await request(app.getHttpServer()).get('/ping').expect(429);
    await app.close();
  });

  it('enforces limits when configured', async () => {
    @Module({
      imports: [XNestRateLimitModule.forRoot({ ttl: 60_000, limit: 1 })],
      controllers: [LimitedController],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    })
    class AppModule {}

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const app = moduleRef.createNestApplication();
    await app.init();

    await request(app.getHttpServer()).get('/ping').expect(200);
    await request(app.getHttpServer()).get('/ping').expect(429);
    await app.close();
  });

  it('does not register throttler providers when disabled', async () => {
    const dynamicModule = XNestRateLimitModule.forRoot({ disabled: true });

    expect(dynamicModule.imports).toEqual([]);
    expect(dynamicModule.exports).toEqual([]);
  });

  it('returns an empty throttler config when disabled asynchronously', async () => {
    @Module({
      imports: [
        XNestRateLimitModule.forRootAsync({
          useFactory: async () => ({ enabled: false }),
        }),
      ],
      controllers: [LimitedController],
    })
    class AppModule {}

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const app = moduleRef.createNestApplication();
    await app.init();

    await request(app.getHttpServer()).get('/ping').expect(200);
    await request(app.getHttpServer()).get('/ping').expect(200);
    await app.close();

    // Sanity: direct ThrottlerModule is still available as the wrapped API.
    expect(typeof ThrottlerModule.forRoot).toBe('function');
  });
});
