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

  it('is a no-op until enabled', () => {
    const setup = vi.spyOn(SwaggerModule, 'setup');

    setupOpenApi({} as INestApplication, {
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

    setupOpenApi(app, {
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

    setupOpenApi(app, {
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

    setupOpenApi(app, {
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
});
