import { describe, expect, it } from 'vitest';

import { authConfig, resolveConfig, type AuthEnv } from './auth.options.js';

describe('authConfig', () => {
  it('is a callable namespaced config factory', () => {
    expect(typeof authConfig).toBe('function');
    expect(authConfig().KEY).toBe(authConfig.KEY);

    const provider = authConfig.asProvider();
    expect(provider).toMatchObject({
      inject: [authConfig.KEY],
      useFactory: expect.any(Function),
    });
    const resolved = authConfig()();
    expect(provider.useFactory(resolved)).toBe(resolved);

    expect(authConfig({}, {}).KEY).toBe(authConfig.KEY);
  });

  it('resolves safe defaults without any env or options', () => {
    expect(resolveConfig({}, {})()).toEqual({
      authentication: {},
      authorization: { enabled: true },
      useTypeormStores: true,
      routePrefix: 'auth',
      enableControllers: true,
      enableSessionProvider: false,
      enableJwtProvider: false,
      enableApiKeyProvider: false,
      apiKey: { prefix: 'xnk', realm: 'api' },
    });
  });

  it('builds access-token options from JWT environment variables', () => {
    const env: AuthEnv = {
      AUTH_JWT_SECRET: '0123456789abcdef0123456789abcdef',
      AUTH_JWT_ISSUER: 'https://issuer.example.com',
      AUTH_JWT_AUDIENCE: 'api',
    };

    expect(resolveConfig({}, env)().authentication).toEqual({
      accessToken: {
        key: '0123456789abcdef0123456789abcdef',
        issuer: 'https://issuer.example.com',
        audience: 'api',
      },
    });
  });

  it('omits optional issuer and audience when only a secret is set', () => {
    const env: AuthEnv = { AUTH_JWT_SECRET: '0123456789abcdef0123456789abcdef' };

    expect(resolveConfig({}, env)().authentication).toEqual({
      accessToken: { key: '0123456789abcdef0123456789abcdef' },
    });
  });

  it('uses environment switches for stores, routes and providers', () => {
    const env: AuthEnv = {
      AUTH_USE_TYPEORM_STORES: 'false',
      AUTH_ROUTE_PREFIX: 'api/auth',
      AUTH_ENABLE_CONTROLLERS: '0',
      AUTH_ALLOW_IN_MEMORY_STORAGE: 'true',
      AUTH_ENABLE_SESSION_PROVIDER: 'true',
      AUTH_ENABLE_JWT_PROVIDER: '1',
      AUTH_ENABLE_API_KEY_PROVIDER: 'true',
      AUTH_API_KEY_PREFIX: 'xkey',
      AUTH_API_KEY_REALM: 'secure',
    };

    const resolved = resolveConfig({}, env)();
    expect(resolved.useTypeormStores).toBe(false);
    expect(resolved.routePrefix).toBe('api/auth');
    expect(resolved.enableControllers).toBe(false);
    expect(resolved.authentication.allowInMemoryStorage).toBe(true);
    expect(resolved.enableSessionProvider).toBe(true);
    expect(resolved.enableJwtProvider).toBe(true);
    expect(resolved.enableApiKeyProvider).toBe(true);
    expect(resolved.apiKey).toEqual({ prefix: 'xkey', realm: 'secure' });
  });

  it('infers credential providers from the pass-through authentication options', () => {
    const resolved = resolveConfig(
      {
        authentication: {
          session: {},
          accessToken: { key: '0123456789abcdef0123456789abcdef' },
        },
      },
      {},
    )();

    expect(resolved.enableSessionProvider).toBe(true);
    expect(resolved.enableJwtProvider).toBe(true);
    expect(resolved.authentication.session).toEqual({});
    expect(resolved.authentication.accessToken).toEqual({
      key: '0123456789abcdef0123456789abcdef',
    });
  });

  it('lets explicit options override environment and inferred defaults', () => {
    const env: AuthEnv = {
      AUTH_USE_TYPEORM_STORES: 'false',
      AUTH_ROUTE_PREFIX: 'from-env',
      AUTH_ENABLE_CONTROLLERS: 'false',
      AUTH_ENABLE_SESSION_PROVIDER: 'false',
      AUTH_ENABLE_JWT_PROVIDER: 'false',
      AUTH_ENABLE_API_KEY_PROVIDER: 'false',
      AUTH_API_KEY_PREFIX: 'env',
      AUTH_API_KEY_REALM: 'env',
      AUTH_JWT_SECRET: '0123456789abcdef0123456789abcdef',
      AUTH_ALLOW_IN_MEMORY_STORAGE: 'false',
    };

    const resolved = resolveConfig(
      {
        authentication: {
          session: {},
          allowInMemoryStorage: true,
          isGlobal: false,
        },
        authorization: { enabled: false },
        useTypeormStores: true,
        routePrefix: 'explicit',
        enableControllers: true,
        enableSessionProvider: true,
        enableJwtProvider: true,
        enableApiKeyProvider: true,
        apiKey: { prefix: 'explicit', realm: 'explicit' },
      },
      env,
    )();

    expect(resolved.authentication).toMatchObject({
      session: {},
      allowInMemoryStorage: true,
      isGlobal: false,
      accessToken: { key: '0123456789abcdef0123456789abcdef' },
    });
    expect(resolved.authorization).toEqual({ enabled: false });
    expect(resolved.useTypeormStores).toBe(true);
    expect(resolved.routePrefix).toBe('explicit');
    expect(resolved.enableControllers).toBe(true);
    expect(resolved.enableSessionProvider).toBe(true);
    expect(resolved.enableJwtProvider).toBe(true);
    expect(resolved.enableApiKeyProvider).toBe(true);
    expect(resolved.apiKey).toEqual({ prefix: 'explicit', realm: 'explicit' });
  });

  it('allows environment switches to disable inferred providers', () => {
    const resolved = resolveConfig(
      {
        authentication: {
          session: {},
          accessToken: { key: '0123456789abcdef0123456789abcdef' },
        },
      },
      {
        AUTH_ENABLE_SESSION_PROVIDER: 'false',
        AUTH_ENABLE_JWT_PROVIDER: '0',
      },
    )();

    expect(resolved.enableSessionProvider).toBe(false);
    expect(resolved.enableJwtProvider).toBe(false);
  });

  it('rejects malformed environment values', () => {
    expect(() =>
      resolveConfig({}, { AUTH_ENABLE_CONTROLLERS: 'yes' })(),
    ).toThrow();
    expect(() =>
      resolveConfig({}, { AUTH_JWT_SECRET: 'too-short' })(),
    ).toThrow();
  });
});
