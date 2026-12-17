import 'reflect-metadata';

import type { INestApplication } from '@nestjs/common';
import { Controller, Get } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { setupOpenApi } from './setup-openapi.js';
import {
  normalizeOpenApiPath,
  resolveOpenApiOptions,
} from './swagger.options.js';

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

describe('OpenAPI options', () => {
  it('uses safe defaults and normalizes paths', () => {
    expect(resolveOpenApiOptions({ title: 'API', version: '1.0.0' })).toEqual({
      enabled: false,
      title: 'API',
      version: '1.0.0',
      description: 'API documentation',
      tags: [],
      path: '/openapi.json',
      docsPath: 'docs',
      ui: 'swagger',
    });
    expect(normalizeOpenApiPath('api.json', '/openapi.json')).toBe('/api.json');
    expect(normalizeOpenApiPath('  ', '/fallback.json')).toBe('/fallback.json');
    expect(
      resolveOpenApiOptions({
        title: 'API',
        version: '1.0.0',
        path: ' /spec.json ',
        docsPath: '/reference/',
      }),
    ).toMatchObject({ path: '/spec.json', docsPath: 'reference' });
  });

  it('is a no-op until enabled', async () => {
    const setup = vi.spyOn(SwaggerModule, 'setup');

    await setupOpenApi({} as INestApplication, {
      enabled: false,
      title: 'API',
      version: '1.0.0',
    });

    expect(setup).not.toHaveBeenCalled();
  });
});

describe('setupOpenApi', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('builds a swagger document with auth schemes and serves it', async () => {
    const app = await createApp();

    await setupOpenApi(app, {
      enabled: true,
      title: 'Configured API',
      version: '2.1.0',
      description: 'Configured description',
      tags: ['health'],
      path: 'openapi.json',
      docsPath: 'docs',
      auth: {
        bearer: true,
        apiKey: { name: 'x-api-key', in: 'header', description: 'API key' },
      },
    });
    await app.init();

    const document = await request(app.getHttpServer())
      .get('/openapi.json')
      .expect(200);

    expect(document.body.info).toMatchObject({
      title: 'Configured API',
      version: '2.1.0',
      description: 'Configured description',
    });
    expect(document.body.paths['/health']).toBeDefined();
    expect(document.body.components.securitySchemes).toMatchObject({
      bearer: { type: 'http', scheme: 'bearer' },
      apiKey: { type: 'apiKey', name: 'x-api-key', in: 'header' },
    });
    await request(app.getHttpServer()).get('/docs').expect(200);
    await app.close();
  });

  it('maps custom auth scheme names and descriptions', async () => {
    const app = await createApp();

    await setupOpenApi(app, {
      enabled: true,
      title: 'Named API',
      version: '1.0.0',
      path: '/spec.json',
      docsPath: 'reference',
      auth: {
        bearer: { name: 'jwt', description: 'JWT bearer' },
        apiKey: {
          name: 'key',
          schemeName: 'custom-key',
          description: 'Custom key',
        },
      },
    });
    await app.init();

    const document = await request(app.getHttpServer())
      .get('/spec.json')
      .expect(200);

    expect(document.body.components.securitySchemes.jwt).toMatchObject({
      type: 'http',
      description: 'JWT bearer',
    });
    expect(
      document.body.components.securitySchemes['custom-key'],
    ).toMatchObject({ type: 'apiKey', name: 'key', in: 'header' });
    await request(app.getHttpServer()).get('/reference').expect(200);
    await app.close();
  });

  it('works with the minimal option set', async () => {
    const app = await createApp();

    await setupOpenApi(app, {
      enabled: true,
      title: 'Minimal API',
      version: '1.0.0',
    });
    await app.init();

    const document = await request(app.getHttpServer())
      .get('/openapi.json')
      .expect(200);

    expect(document.body.info.title).toBe('Minimal API');
    expect(document.body.components.securitySchemes).toBeUndefined();
    await app.close();
  });

  it('serves definitions only when the UI is disabled', async () => {
    const app = await createApp();

    await setupOpenApi(app, {
      enabled: true,
      title: 'Definitions API',
      version: '1.0.0',
      ui: false,
    });
    await app.init();

    await request(app.getHttpServer()).get('/openapi.json').expect(200);
    await request(app.getHttpServer()).get('/docs').expect(404);
    await app.close();
  });

  it('mounts the optional Scalar UI using the installed peer', async () => {
    const app = await createApp();

    await setupOpenApi(app, {
      enabled: true,
      title: 'Scalar API',
      version: '1.0.0',
      ui: 'scalar',
      path: 'openapi.json',
      docsPath: 'reference',
    });
    await app.init();

    const response = await request(app.getHttpServer())
      .get('/reference')
      .expect(200);

    expect(response.headers['content-type']).toMatch(/html/);
    await request(app.getHttpServer()).get('/openapi.json').expect(200);
    await app.close();
  });

  it('passes Scalar options and detects the Fastify adapter', async () => {
    const use = vi.fn();
    const setup = vi
      .spyOn(SwaggerModule, 'setup')
      .mockImplementation(() => undefined);
    const apiReference = vi.fn(() => vi.fn());
    const app = {
      use,
      getHttpAdapter: () => ({ getType: () => 'fastify' }),
    } as unknown as INestApplication;

    await setupOpenApi(
      app,
      {
        enabled: true,
        title: 'Scalar API',
        version: '1.0.0',
        ui: 'scalar',
        path: 'openapi.json',
        docsPath: 'docs',
        scalar: {
          theme: 'purple',
          cdn: 'https://cdn.example',
          withFastify: false,
        },
      },
      async () => ({ apiReference }),
    );

    expect(setup).toHaveBeenCalledWith(
      'docs',
      app,
      expect.any(Function),
      expect.objectContaining({ ui: false }),
    );
    expect(use).toHaveBeenCalledWith('/docs', expect.any(Function));
    expect(apiReference).toHaveBeenCalledWith({
      url: '/openapi.json',
      theme: 'purple',
      cdn: 'https://cdn.example',
      withFastify: false,
    });
  });

  it('uses adapter detection when Scalar has no explicit options', async () => {
    vi.spyOn(SwaggerModule, 'setup').mockImplementation(() => undefined);
    const use = vi.fn();
    const apiReference = vi.fn(() => vi.fn());
    const fastifyApp = {
      use,
      getHttpAdapter: () => ({ getType: () => 'fastify' }),
    } as unknown as INestApplication;

    await setupOpenApi(
      fastifyApp,
      { enabled: true, title: 'API', version: '1', ui: 'scalar' },
      async () => ({ apiReference }),
    );
    expect(apiReference).toHaveBeenCalledWith({
      url: '/openapi.json',
      withFastify: true,
    });

    const plainApp = {
      use,
      getHttpAdapter: () => ({}),
    } as unknown as INestApplication;
    await setupOpenApi(
      plainApp,
      { enabled: true, title: 'API', version: '1', ui: 'scalar' },
      async () => ({ apiReference }),
    );
    expect(apiReference).toHaveBeenLastCalledWith({
      url: '/openapi.json',
      withFastify: false,
    });
  });

  it('reports a clear error when the Scalar peer is missing', async () => {
    vi.spyOn(SwaggerModule, 'setup').mockImplementation(() => undefined);
    const app = {
      use: vi.fn(),
      getHttpAdapter: () => ({}),
    } as unknown as INestApplication;

    await expect(
      setupOpenApi(
        app,
        { enabled: true, title: 'API', version: '1', ui: 'scalar' },
        async () => {
          throw new Error('Cannot find module');
        },
      ),
    ).rejects.toThrow(/Scalar UI is enabled/);
  });
});
