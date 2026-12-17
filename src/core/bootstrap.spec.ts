import 'reflect-metadata';

import type { INestApplication } from '@nestjs/common';
import { Controller, Get, Module } from '@nestjs/common';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { bootstrapXNestApp } from './bootstrap.js';
import {
  DEFAULT_BOOTSTRAP_PORT,
  resolveBootstrapOptions,
} from './bootstrap.options.js';

interface RecordedCall {
  readonly name: string;
  readonly args: readonly unknown[];
}

function createFakeApp(): {
  app: INestApplication;
  calls: RecordedCall[];
  spies: {
    use: ReturnType<typeof vi.fn>;
    enableCors: ReturnType<typeof vi.fn>;
    enableCsrfProtection: ReturnType<typeof vi.fn>;
    useGlobalPipes: ReturnType<typeof vi.fn>;
    useGlobalFilters: ReturnType<typeof vi.fn>;
    useGlobalInterceptors: ReturnType<typeof vi.fn>;
    enableShutdownHooks: ReturnType<typeof vi.fn>;
    listen: ReturnType<typeof vi.fn>;
  };
} {
  const calls: RecordedCall[] = [];
  const record =
    (name: string) =>
    (...args: unknown[]): void => {
      calls.push({ name, args });
    };

  const spies = {
    use: vi.fn(record('use')),
    enableCors: vi.fn(record('enableCors')),
    enableCsrfProtection: vi.fn(record('enableCsrfProtection')),
    useGlobalPipes: vi.fn(record('useGlobalPipes')),
    useGlobalFilters: vi.fn(record('useGlobalFilters')),
    useGlobalInterceptors: vi.fn(record('useGlobalInterceptors')),
    enableShutdownHooks: vi.fn(record('enableShutdownHooks')),
    listen: vi.fn(async (...args: unknown[]) => {
      calls.push({ name: 'listen', args });
      return app;
    }),
  };

  const app = {
    ...spies,
    getHttpAdapter: () => ({ getType: () => 'express' }),
  } as unknown as INestApplication;

  return { app, calls, spies };
}

@Controller()
class HealthController {
  @Get('health')
  health(): object {
    return { status: 'ok' };
  }
}

@Module({ controllers: [HealthController] })
class HealthModule {}

@Module({})
class EmptyModule {}

describe('bootstrap options', () => {
  it('uses safe opt-in defaults', () => {
    const resolved = resolveBootstrapOptions();

    expect(resolved.port).toBe(DEFAULT_BOOTSTRAP_PORT);
    expect(resolved.listen).toBe(true);
    expect(resolved.securityHeaders).toEqual({});
    expect(resolved.cors).toBeUndefined();
    expect(resolved.csrf).toBeUndefined();
    expect(resolved.pipes).toEqual([]);
    expect(resolved.filters).toEqual([]);
    expect(resolved.interceptors).toEqual([]);
    expect(resolved.swagger).toBeUndefined();
    expect(resolved.shutdownHooks).toBe(false);
    expect(resolved.steps).toEqual([]);
  });

  it('rejects unsafe or invalid options', () => {
    expect(() =>
      resolveBootstrapOptions({ cors: true } as unknown as {
        cors?: false;
      }),
    ).toThrow(/wildcard/);
    expect(() =>
      resolveBootstrapOptions({
        shutdownHooks: null,
      } as unknown as { shutdownHooks?: boolean }),
    ).toThrow(/null/);
    expect(() =>
      resolveBootstrapOptions({
        steps: [
          {
            name: 'bad',
            phase: 'unknown' as never,
            setup: vi.fn(),
          },
        ],
      }),
    ).toThrow(/Unknown bootstrap setup phase/);
    expect(() =>
      resolveBootstrapOptions({
        steps: [
          { name: 'same', phase: 'csrf', setup: vi.fn() },
          { name: 'same', phase: 'csrf', setup: vi.fn() },
        ],
      }),
    ).toThrow(/Duplicate bootstrap setup step/);
  });

  it('sorts custom steps by phase, name, then registration order', () => {
    const setup = vi.fn();
    const steps = [
      { name: 'zeta', phase: 'swagger' as const, setup },
      { name: 'beta', phase: 'csrf' as const, setup },
      { name: 'alpha', phase: 'csrf' as const, setup },
      { name: 'later', setup },
    ];

    const resolved = resolveBootstrapOptions({ steps });

    expect(resolved.steps.map((step) => `${step.phase}:${step.name}`)).toEqual([
      'csrf:alpha',
      'csrf:beta',
      'custom:later',
      'swagger:zeta',
    ]);
    expect(steps.map((step) => step.name)).toEqual([
      'zeta',
      'beta',
      'alpha',
      'later',
    ]);
  });

  it('normalizes and validates CSRF options', () => {
    const predicate = (request: unknown) =>
      (request as { path?: string }).path === '/health';
    expect(
      resolveBootstrapOptions({
        csrf: {
          enabled: true,
          trustedOrigins: ['https://admin.example.com'],
          exclude: [{ path: '/webhooks', method: 1 }],
        },
      }).csrf,
    ).toEqual({
      enabled: true,
      trustedOrigins: ['https://admin.example.com'],
      exclude: [{ path: '/webhooks', method: 1 }],
    });
    expect(
      resolveBootstrapOptions({ csrf: { exclude: predicate } }).csrf,
    ).toEqual({ enabled: true, exclude: predicate });
    expect(
      resolveBootstrapOptions({ csrf: { disabled: true } }).csrf?.enabled,
    ).toBe(false);
    expect(() =>
      resolveBootstrapOptions({
        csrf: { trustedOrigins: [1] } as unknown as {
          trustedOrigins?: string[];
        },
      }),
    ).toThrow(/trustedOrigins/);
    expect(() =>
      resolveBootstrapOptions({
        csrf: { exclude: [1] } as unknown as { exclude?: string[] },
      }),
    ).toThrow(/exclude/);
    expect(() =>
      resolveBootstrapOptions({
        csrf: { ignored: true } as unknown as { enabled?: boolean },
      }),
    ).toThrow(/Unsupported bootstrap CSRF options/);
  });
});

describe('bootstrapXNestApp', () => {
  it('applies only safe defaults when no helpers are configured', async () => {
    const { app, calls, spies } = createFakeApp();

    const result = await bootstrapXNestApp({ app, listen: false });

    expect(result).toBe(app);
    expect(calls.map((call) => call.name)).toEqual(['use']);
    expect(spies.enableCors).not.toHaveBeenCalled();
    expect(spies.enableCsrfProtection).not.toHaveBeenCalled();
    expect(spies.listen).not.toHaveBeenCalled();
  });

  it('runs built-in helpers and custom steps in deterministic order', async () => {
    const { app, calls, spies } = createFakeApp();
    const pipe = { transform: vi.fn((value: unknown) => value) };
    const filter = { catch: vi.fn() };
    const interceptor = { intercept: vi.fn() };
    const custom = vi.fn(() => {
      calls.push({ name: 'custom', args: [] });
    });

    await bootstrapXNestApp({
      app,
      listen: false,
      cors: { origin: 'https://app.example.com' },
      csrf: {
        enabled: true,
        trustedOrigins: ['https://admin.example.com'],
        exclude: ['/health'],
      },
      pipes: [pipe],
      filters: [filter as never],
      interceptors: [interceptor as never],
      shutdownHooks: true,
      steps: [{ name: 'custom', phase: 'custom', setup: custom }],
    });

    expect(calls.map((call) => call.name)).toEqual([
      'use',
      'enableCors',
      'enableCsrfProtection',
      'useGlobalPipes',
      'useGlobalFilters',
      'useGlobalInterceptors',
      'custom',
      'enableShutdownHooks',
    ]);
    expect(spies.enableCors).toHaveBeenCalledWith({
      origin: 'https://app.example.com',
    });
    expect(spies.enableCsrfProtection).toHaveBeenCalledWith({
      trustedOrigins: ['https://admin.example.com'],
      exclude: ['/health'],
    });
    expect(spies.useGlobalPipes).toHaveBeenCalledWith(pipe);
    expect(spies.useGlobalFilters).toHaveBeenCalledWith(filter);
    expect(spies.useGlobalInterceptors).toHaveBeenCalledWith(interceptor);
    expect(spies.enableShutdownHooks).toHaveBeenCalledWith();
    expect(custom).toHaveBeenCalledTimes(1);
  });

  it('does not call disabled helpers', async () => {
    const { app, calls } = createFakeApp();

    await bootstrapXNestApp({
      app,
      listen: false,
      securityHeaders: false,
      cors: false,
      csrf: false,
      shutdownHooks: false,
    });

    expect(calls).toEqual([]);
  });

  it('supports shutdown hook signals and options', async () => {
    const signalApp = createFakeApp();
    await bootstrapXNestApp({
      app: signalApp.app,
      listen: false,
      securityHeaders: false,
      shutdownHooks: ['SIGTERM'],
    });
    expect(signalApp.spies.enableShutdownHooks).toHaveBeenCalledWith([
      'SIGTERM',
    ]);

    const optionApp = createFakeApp();
    await bootstrapXNestApp({
      app: optionApp.app,
      listen: false,
      securityHeaders: false,
      shutdownHooks: { useProcessExit: false },
    });
    expect(optionApp.spies.enableShutdownHooks).toHaveBeenCalledWith(
      undefined,
      { useProcessExit: false },
    );
  });

  it('listens on the configured port', async () => {
    const { app, spies } = createFakeApp();

    await bootstrapXNestApp({ app, port: 4321 });

    expect(spies.listen).toHaveBeenCalledWith(4321);
  });

  it('mounts OpenAPI JSON when swagger is enabled', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [HealthModule],
    }).compile();
    const app = moduleRef.createNestApplication();

    await bootstrapXNestApp({
      app,
      listen: false,
      securityHeaders: false,
      swagger: {
        enabled: true,
        title: 'Bootstrap test API',
        version: '1.0.0',
        ui: false,
      },
    });

    const response = await request(app.getHttpServer())
      .get('/openapi.json')
      .expect(200);
    expect(response.body.info.title).toBe('Bootstrap test API');
    await app.close();
  });

  it('creates an app from a module, extra imports, or an adapter', async () => {
    const fromModule = await bootstrapXNestApp({
      module: EmptyModule,
      listen: false,
      securityHeaders: false,
      appOptions: { logger: false, abortOnError: false },
    });
    expect(fromModule).toBeDefined();
    await fromModule.close();

    const fromImports = await bootstrapXNestApp({
      imports: [EmptyModule],
      listen: false,
      securityHeaders: false,
      appOptions: { logger: false, abortOnError: false },
    });
    expect(fromImports).toBeDefined();
    await fromImports.close();

    const fromAdapter = await bootstrapXNestApp({
      module: EmptyModule,
      adapter: new FastifyAdapter(),
      listen: false,
      securityHeaders: false,
      appOptions: { logger: false, abortOnError: false },
    });
    expect(fromAdapter).toBeDefined();
    await fromAdapter.getHttpAdapter().getInstance().ready();
    await fromAdapter.close();
  });

  it('requires an app, module, or imports when creating an app', async () => {
    await expect(
      bootstrapXNestApp({ listen: false, securityHeaders: false }),
    ).rejects.toThrow(/requires an app, entry module, or imports/);
  });
});
