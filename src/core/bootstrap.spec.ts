import 'reflect-metadata';

import type { INestApplication } from '@nestjs/common';
import { Controller, Get, Module } from '@nestjs/common';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { securityConfig } from '../security/index.js';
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
    useSecurityHeaders: ReturnType<typeof vi.fn>;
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
    useSecurityHeaders: vi.fn(record('useSecurityHeaders')),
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
    expect(resolved.security).toEqual(securityConfig());
    expect(resolved.pipes).toEqual([]);
    expect(resolved.filters).toEqual([]);
    expect(resolved.interceptors).toEqual([]);
    expect(resolved.swagger).toBeUndefined();
    expect(resolved.shutdownHooks).toBe(false);
    expect(resolved.steps).toEqual([]);
  });

  it('rejects unsafe or invalid options', () => {
    expect(() =>
      resolveBootstrapOptions({
        security: { cors: true } as never,
      }),
    ).toThrow(/options/);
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

  it('resolves partial security configuration', () => {
    const predicate = (request: unknown) =>
      (request as { path?: string }).path === '/health';
    const config = securityConfig({
      csrf: {
        trustedOrigins: ['https://admin.example.com'],
        exclude: predicate,
      },
    });

    expect(resolveBootstrapOptions({ security: config }).security).toEqual(
      config,
    );
    expect(
      resolveBootstrapOptions({ security: { csrf: {} } }).security,
    ).toEqual(securityConfig({ csrf: {} }));
    expect(resolveBootstrapOptions({ security: false }).security).toBe(false);
  });
});

describe('bootstrapXNestApp', () => {
  it('applies only safe defaults when no helpers are configured', async () => {
    const { app, calls, spies } = createFakeApp();

    const result = await bootstrapXNestApp({ app, listen: false });

    expect(result).toBe(app);
    expect(calls.map((call) => call.name)).toEqual([
      'useSecurityHeaders',
      'enableCors',
    ]);
    expect(spies.useSecurityHeaders).toHaveBeenCalledWith(
      securityConfig().headers,
    );
    expect(spies.enableCors).toHaveBeenCalledWith({});
    expect(spies.enableCsrfProtection).not.toHaveBeenCalled();
    expect(spies.listen).not.toHaveBeenCalled();
  });

  it('applies configured security headers to real responses', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [HealthModule],
    }).compile();
    const app = moduleRef.createNestApplication();

    await bootstrapXNestApp({
      app,
      listen: false,
      security: securityConfig(),
    });
    await app.init();

    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200);

    expect(response.headers['content-security-policy']).toContain(
      'https://cdn.jsdelivr.net',
    );
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
    await app.close();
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
      security: securityConfig({
        cors: { origin: 'https://app.example.com' },
        csrf: {
          trustedOrigins: ['https://admin.example.com'],
          exclude: ['/health'],
        },
      }),
      pipes: [pipe],
      filters: [filter as never],
      interceptors: [interceptor as never],
      shutdownHooks: true,
      steps: [{ name: 'custom', phase: 'custom', setup: custom }],
    });

    expect(calls.map((call) => call.name)).toEqual([
      'useSecurityHeaders',
      'enableCors',
      'enableCsrfProtection',
      'useGlobalPipes',
      'useGlobalFilters',
      'useGlobalInterceptors',
      'custom',
      'enableShutdownHooks',
    ]);
    expect(spies.useSecurityHeaders).toHaveBeenCalledWith(
      securityConfig().headers,
    );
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
      security: false,
      shutdownHooks: false,
    });

    expect(calls).toEqual([]);
  });

  it('supports shutdown hook signals and options', async () => {
    const signalApp = createFakeApp();
    await bootstrapXNestApp({
      app: signalApp.app,
      listen: false,
      security: false,
      shutdownHooks: ['SIGTERM'],
    });
    expect(signalApp.spies.enableShutdownHooks).toHaveBeenCalledWith([
      'SIGTERM',
    ]);

    const optionApp = createFakeApp();
    await bootstrapXNestApp({
      app: optionApp.app,
      listen: false,
      security: false,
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

  it('mounts OpenAPI JSON when a swagger config is provided', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [HealthModule],
    }).compile();
    const app = moduleRef.createNestApplication();

    await bootstrapXNestApp({
      app,
      listen: false,
      security: false,
      swagger: {
        title: 'Bootstrap test API',
        version: '1.0.0',
        ui: false,
      },
    });

    const response = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    expect(response.body.info.title).toBe('Bootstrap test API');
    await app.close();
  });

  it('creates an app from a module, extra imports, or an adapter', async () => {
    const fromModule = await bootstrapXNestApp({
      module: EmptyModule,
      listen: false,
      security: false,
      appOptions: { logger: false, abortOnError: false },
    });
    expect(fromModule).toBeDefined();
    await fromModule.close();

    const fromImports = await bootstrapXNestApp({
      imports: [EmptyModule],
      listen: false,
      security: false,
      appOptions: { logger: false, abortOnError: false },
    });
    expect(fromImports).toBeDefined();
    await fromImports.close();

    const fromAdapter = await bootstrapXNestApp({
      module: EmptyModule,
      adapter: new FastifyAdapter(),
      listen: false,
      security: false,
      appOptions: { logger: false, abortOnError: false },
    });
    expect(fromAdapter).toBeDefined();
    await fromAdapter.getHttpAdapter().getInstance().ready();
    await fromAdapter.close();
  });

  it('requires an app, module, or imports when creating an app', async () => {
    await expect(
      bootstrapXNestApp({ listen: false, security: false }),
    ).rejects.toThrow(/requires an app, entry module, or imports/);
  });
});
