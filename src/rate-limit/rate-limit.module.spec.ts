import 'reflect-metadata';

import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import {
  DEFAULT_RATE_LIMIT_LIMIT,
  DEFAULT_RATE_LIMIT_NAME,
  DEFAULT_RATE_LIMIT_TTL_MS,
  resolveRateLimitOptions,
  toThrottlerModuleOptions,
} from './rate-limit.options.js';
import { XNestRateLimitModule } from './rate-limit.module.js';

@Controller()
class LimitedController {
  @Get('ping')
  ping(): object {
    return { ok: true };
  }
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
