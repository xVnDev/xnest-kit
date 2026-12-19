import type { TypeOrmModuleAsyncOptions } from '@nestjs/typeorm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resolveConfig, typeormConfig } from './index.js';

const envNames = [
  'DATABASE_TYPE',
  'DATABASE_URL',
  'DATABASE_URLS',
  'DATABASE_SYNCHRONIZE',
  'DATABASE_LOGGING',
  'DATABASE_AUTO_LOAD_ENTITIES',
  'DATABASE_RETRY_ATTEMPTS',
  'DATABASE_RETRY_DELAY',
  'DATABASE_MANUAL_INITIALIZATION',
  'DATABASE_SSL',
] as const;

describe('typeormConfig', () => {
  beforeEach(() => {
    for (const name of envNames) {
      vi.stubEnv(name, undefined);
    }
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is a callable namespaced config factory', () => {
    expect(typeof typeormConfig).toBe('function');
    expect(typeof resolveConfig).toBe('function');
    expect(typeof typeormConfig()).toBe('function');
    expect(typeormConfig().KEY).toBe(typeormConfig.KEY);

    const provider = typeormConfig.asProvider();
    expect(provider).toMatchObject({
      inject: [typeormConfig.KEY],
      useFactory: expect.any(Function),
    });
    expect(provider.useFactory(typeormConfig()())).toEqual(typeormConfig()());

    const asyncOptions: TypeOrmModuleAsyncOptions[] = [
      typeormConfig.asProvider(),
      typeormConfig().asProvider(),
      typeormConfig({ logging: true }).asProvider(),
    ];
    expect(asyncOptions).toHaveLength(3);
  });

  it('resolves defaults from env', () => {
    vi.stubEnv('DATABASE_TYPE', 'postgres');
    vi.stubEnv('DATABASE_URL', 'postgres://primary/db');
    vi.stubEnv('DATABASE_SYNCHRONIZE', 'true');
    vi.stubEnv('DATABASE_LOGGING', '1');
    vi.stubEnv('DATABASE_AUTO_LOAD_ENTITIES', 'false');
    vi.stubEnv('DATABASE_RETRY_ATTEMPTS', '3');
    vi.stubEnv('DATABASE_RETRY_DELAY', '500');
    vi.stubEnv('DATABASE_MANUAL_INITIALIZATION', 'true');
    vi.stubEnv('DATABASE_SSL', 'true');

    expect(typeormConfig()()).toMatchObject({
      type: 'postgres',
      url: 'postgres://primary/db',
      ssl: true,
      synchronize: true,
      logging: true,
      autoLoadEntities: false,
      retryAttempts: 3,
      retryDelay: 500,
      manualInitialization: true,
    });
  });

  it('applies defaults when env is missing', () => {
    expect(typeormConfig()()).toMatchObject({
      type: 'postgres',
      ssl: false,
      synchronize: false,
      logging: false,
      autoLoadEntities: false,
      retryAttempts: 10,
      retryDelay: 3000,
      manualInitialization: false,
    });
  });

  it('uses DATABASE_URLS for primary/replicas', () => {
    vi.stubEnv('DATABASE_URL', 'postgres://ignored/db');
    vi.stubEnv('DATABASE_URLS', 'postgres://writer/db,,postgres://reader/db');

    expect(typeormConfig()()).toMatchObject({
      url: 'postgres://writer/db',
      replication: {
        master: { url: 'postgres://writer/db' },
        slaves: [{ url: 'postgres://reader/db' }],
      },
    });
  });

  it('supports override forms', () => {
    const env = { DATABASE_URL: 'postgres://env/db', DATABASE_SSL: 'true' };

    expect(typeormConfig({ logging: true }).KEY).toBe(typeormConfig.KEY);
    expect(typeormConfig({ logging: true })()).toMatchObject({ logging: true });
    expect(resolveConfig({ logging: true }, env)()).toMatchObject({
      url: 'postgres://env/db',
      ssl: true,
      logging: true,
    });

    vi.stubEnv('DATABASE_LOGGING', 'true');
    expect(typeormConfig({ logging: false })()).toMatchObject({
      logging: false,
    });
  });

  it('throws on invalid env values', () => {
    vi.stubEnv('DATABASE_SSL', 'nope');
    expect(() => typeormConfig()()).toThrow();

    vi.stubEnv('DATABASE_SSL', undefined);
    vi.stubEnv('DATABASE_RETRY_ATTEMPTS', '-1');
    expect(() => typeormConfig()()).toThrow();

    vi.stubEnv('DATABASE_RETRY_ATTEMPTS', undefined);
    vi.stubEnv('DATABASE_SYNCHRONIZE', 'yes');
    expect(() => typeormConfig()()).toThrow();
  });
});
