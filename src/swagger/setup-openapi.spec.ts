import 'reflect-metadata';

import type { INestApplication } from '@nestjs/common';
import { Controller, Get } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ScalarModuleLoader } from './setup-openapi.js';
import { setupOpenApi } from './setup-openapi.js';
import { swaggerConfig } from './swagger.config.js';

@Controller()
class DocsController {
  @Get('health')
  health(): object {
    return { status: 'ok' };
  }
}

async function createApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [DocsController],
  }).compile();
  return moduleRef.createNestApplication();
}

function fakeScalarLoader(
  apiReference: ReturnType<typeof vi.fn>,
): ScalarModuleLoader {
  return (async () => ({ apiReference })) as unknown as ScalarModuleLoader;
}

describe('swaggerConfig', () => {
  it('provides safe defaults in its static and callable forms', () => {
    const defaults = {
      title: 'API',
      version: '1.0.0',
      description: 'API documentation',
      tags: [],
      path: 'docs',
      ui: 'swagger',
    };

    expect(swaggerConfig.title).toBe(defaults.title);
    expect(swaggerConfig.version).toBe(defaults.version);
    expect(swaggerConfig.description).toBe(defaults.description);
    expect(swaggerConfig.tags).toEqual(defaults.tags);
    expect(swaggerConfig.path).toBe(defaults.path);
    expect(swaggerConfig.ui).toBe(defaults.ui);
    expect(swaggerConfig()).toEqual(defaults);
    expect(swaggerConfig({ title: 'Users' })).toEqual({
      ...defaults,
      title: 'Users',
    });
  });

  it('normalizes the mount path and trims metadata', () => {
    expect(
      swaggerConfig({
        title: '  Users  ',
        version: '  2.0.0 ',
        path: '///reference///',
      }),
    ).toMatchObject({
      title: 'Users',
      version: '2.0.0',
      path: 'reference',
    });
    expect(swaggerConfig({ path: ' / ' }).path).toBe('docs');
  });

  it('only includes scalar and auth when configured', () => {
    expect(swaggerConfig({ ui: 'scalar' })).not.toHaveProperty('scalar');
    expect(
      swaggerConfig({
        ui: 'scalar',
        scalar: { theme: 'moon', nonce: 'test-nonce' },
        auth: { bearer: true, apiKey: { name: 'x-api-key' } },
      }),
    ).toMatchObject({
      ui: 'scalar',
      scalar: { theme: 'moon', nonce: 'test-nonce' },
      auth: { bearer: true, apiKey: { name: 'x-api-key' } },
    });
  });

  it('passes cookie auth options through', () => {
    expect(
      swaggerConfig({
        auth: {
          cookie: {
            name: 'sid',
            schemeName: 'session',
            description: 'Session',
          },
        },
      }).auth,
    ).toEqual({
      cookie: { name: 'sid', schemeName: 'session', description: 'Session' },
    });
  });
});

describe('setupOpenApi', () => {
  const apps: INestApplication[] = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
    vi.restoreAllMocks();
  });

  async function startApp() {
    const app = await createApp();
    apps.push(app);
    return app;
  }

  it('mounts the JSON document and built-in Swagger UI with static defaults', async () => {
    const app = await startApp();

    await setupOpenApi(app, swaggerConfig);
    await app.init();

    const response = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    expect(response.body.info).toMatchObject({
      title: 'API',
      version: '1.0.0',
      description: 'API documentation',
    });
    await request(app.getHttpServer()).get('/docs').expect(200);
  });

  it('mounts the JSON document and built-in Swagger UI with overrides', async () => {
    const app = await startApp();

    await setupOpenApi(
      app,
      swaggerConfig({ title: 'Users', version: '2.0.0' }),
    );
    await app.init();

    const response = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    expect(response.body.info).toMatchObject({
      title: 'Users',
      version: '2.0.0',
      description: 'API documentation',
    });
    await request(app.getHttpServer()).get('/docs').expect(200);
  });

  it('registers configured tags and auth schemes in the document', async () => {
    const app = await startApp();

    await setupOpenApi(
      app,
      swaggerConfig({
        tags: ['users'],
        auth: {
          bearer: { name: 'access', description: 'JWT access token' },
          apiKey: { name: 'x-api-key', in: 'header', schemeName: 'api-key' },
          cookie: true,
        },
      }),
    );
    await app.init();

    const response = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    expect(response.body.tags).toMatchObject([{ name: 'users' }]);
    expect(response.body.components.securitySchemes).toMatchObject({
      access: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'api-key': { type: 'apiKey', name: 'x-api-key', in: 'header' },
      cookie: { type: 'apiKey', in: 'cookie', name: '__Host-sid' },
    });
  });

  it('uses default scheme names and locations when auth details are minimal', async () => {
    const app = await startApp();

    await setupOpenApi(
      app,
      swaggerConfig({
        auth: { bearer: true, apiKey: { name: 'x-api-key' } },
      }),
    );
    await app.init();

    const response = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    expect(response.body.components.securitySchemes).toMatchObject({
      bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      apiKey: { type: 'apiKey', name: 'x-api-key', in: 'header' },
    });
  });

  it('registers custom cookie scheme metadata', async () => {
    const app = await startApp();

    await setupOpenApi(
      app,
      swaggerConfig({
        auth: {
          cookie: {
            name: 'sid',
            schemeName: 'session',
            description: 'Session',
          },
        },
      }),
    );
    await app.init();

    const response = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    expect(response.body.components.securitySchemes).toMatchObject({
      session: {
        type: 'apiKey',
        in: 'cookie',
        name: 'sid',
        description: 'Session',
      },
    });
  });

  it('mounts Scalar instead of the built-in UI with forwarded options', async () => {
    const apiReference = vi.fn(() => (_req: unknown, res: unknown) => {
      (res as { end: () => void }).end();
    });
    const app = await startApp();

    await setupOpenApi(
      app,
      swaggerConfig({
        ui: 'scalar',
        path: '/reference/',
        scalar: {
          theme: 'purple',
          cdn: 'https://cdn.example.com',
          nonce: 'test-nonce',
        },
      }),
      fakeScalarLoader(apiReference),
    );
    await app.init();

    expect(apiReference).toHaveBeenCalledWith({
      url: '/reference-json',
      theme: 'purple',
      cdn: 'https://cdn.example.com',
      nonce: 'test-nonce',
      withFastify: false,
    });
    await request(app.getHttpServer()).get('/reference/').expect(200);
    await request(app.getHttpServer()).get('/reference-json').expect(200);
  });

  it('mounts the installed Scalar peer by default', async () => {
    const app = await startApp();

    await setupOpenApi(
      app,
      swaggerConfig({
        ui: 'scalar',
        path: 'reference',
        scalar: { nonce: 'test-nonce' },
      }),
    );
    await app.init();

    const response = await request(app.getHttpServer())
      .get('/reference')
      .expect(200);
    expect(response.headers['content-type']).toMatch(/html/);
    expect(response.text).toContain('https://cdn.jsdelivr.net');
    expect(response.text).toContain('nonce="test-nonce"');
    await request(app.getHttpServer()).get('/reference-json').expect(200);
  });

  it('detects Fastify unless withFastify is overridden', async () => {
    vi.spyOn(SwaggerModule, 'setup').mockImplementation(() => undefined);
    const use = vi.fn();
    const apiReference = vi.fn(() => vi.fn());
    const app = {
      use,
      getHttpAdapter: () => ({ getType: () => 'fastify' }),
    } as unknown as INestApplication;

    await setupOpenApi(
      app,
      swaggerConfig({ ui: 'scalar' }),
      fakeScalarLoader(apiReference),
    );
    expect(apiReference).toHaveBeenCalledWith(
      expect.objectContaining({ withFastify: true }),
    );

    apiReference.mockClear();
    await setupOpenApi(
      app,
      swaggerConfig({
        ui: 'scalar',
        scalar: { withFastify: false },
      }),
      fakeScalarLoader(apiReference),
    );
    expect(apiReference).toHaveBeenCalledWith(
      expect.objectContaining({ withFastify: false }),
    );
  });

  it('reports a missing Scalar peer with an actionable error', async () => {
    vi.spyOn(SwaggerModule, 'setup').mockImplementation(() => undefined);
    const app = {
      use: vi.fn(),
      getHttpAdapter: () => ({}),
    } as unknown as INestApplication;

    await expect(
      setupOpenApi(app, swaggerConfig({ ui: 'scalar' }), async () => {
        throw new Error('Cannot find module');
      }),
    ).rejects.toThrow(
      'Scalar UI is selected but "@scalar/nestjs-api-reference" is not available',
    );
  });

  it('skips UI setup when ui is false', async () => {
    const setup = vi
      .spyOn(SwaggerModule, 'setup')
      .mockImplementation(() => undefined);
    const apiReference = vi.fn(() => vi.fn());
    const app = {
      use: vi.fn(),
      getHttpAdapter: () => ({}),
    } as unknown as INestApplication;

    await setupOpenApi(
      app,
      swaggerConfig({ ui: false }),
      fakeScalarLoader(apiReference),
    );

    expect(setup).toHaveBeenCalledWith(
      'docs',
      app,
      expect.any(Function),
      expect.objectContaining({ ui: false }),
    );
    expect(apiReference).not.toHaveBeenCalled();
  });
});
