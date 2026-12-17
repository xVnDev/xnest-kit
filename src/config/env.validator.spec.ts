import { z } from 'zod';
import { describe, expect, it } from 'vitest';

import {
  createPresetEnvSchema,
  defaultEnvPresetNames,
  envPresets,
} from './presets.js';
import {
  createEnvSchema,
  EnvValidationError,
  formatEnvValidationError,
  validateEnv,
  validateEnvOptions,
} from './env.validator.js';

const schema = createEnvSchema({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.coerce.number().int().positive(),
  DATABASE_URL: z.url(),
  API_SECRET: z.string().min(8),
});

const validEnv = {
  NODE_ENV: 'test',
  PORT: '3000',
  DATABASE_URL: 'postgres://localhost/test',
  API_SECRET: 'super-secret-value',
};

describe('createEnvSchema', () => {
  it('composes raw shapes into a Zod object schema', () => {
    expect(schema.safeParse(validEnv).success).toBe(true);
  });

  it('composes env presets with defaults', () => {
    const presetSchema = createPresetEnvSchema(['app', 'db']);
    const config = validateEnv(presetSchema, {});

    expect(config.APP_NAME).toBe('xnest-app');
    expect(config.NODE_ENV).toBe('development');
    expect(config.PORT).toBe(3000);
    expect(config.DATABASE_URL).toBe(
      'postgres://postgres:postgres@localhost:5432/app',
    );
    expect(config.DATABASE_POOL_SIZE).toBe(10);
  });

  it('exposes all built-in preset groups', () => {
    expect(Object.keys(envPresets)).toEqual([...defaultEnvPresetNames]);

    const config = validateEnv(createPresetEnvSchema(), {});
    expect(config).toMatchObject({
      APP_NAME: 'xnest-app',
      AUTH_SECRET: 'development-secret',
      DATABASE_POOL_SIZE: 10,
      MAIL_FROM: 'no-reply@example.com',
      REDIS_URL: 'redis://localhost:6379',
    });
  });

  it('fails fast when a preset value is invalid', () => {
    expect(() =>
      validateEnv(createPresetEnvSchema(['auth']), { AUTH_SECRET: 'short' }),
    ).toThrow(EnvValidationError);
  });
});

describe('validateEnv', () => {
  it('returns a typed object for valid env', () => {
    const config = validateEnv(schema, validEnv);

    expect(config).toEqual({
      NODE_ENV: 'test',
      PORT: 3000,
      DATABASE_URL: 'postgres://localhost/test',
      API_SECRET: 'super-secret-value',
    });
  });

  it('throws readable errors for invalid env', () => {
    let error: unknown;
    try {
      validateEnv(schema, {
        ...validEnv,
        PORT: 'not-a-number',
        DATABASE_URL: 'bad-url',
      });
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(EnvValidationError);
    expect((error as Error).message).toContain(
      'Invalid environment configuration:',
    );
    expect((error as Error).message).toContain('PORT');
    expect((error as Error).message).toContain('DATABASE_URL');
  });

  it('throws readable errors for missing required keys', () => {
    expect(() => validateEnv(schema, { NODE_ENV: 'test' })).toThrow(
      /Invalid environment configuration:[\s\S]*API_SECRET/,
    );
  });

  it('does not include secret values in errors by default', () => {
    let error: unknown;
    try {
      validateEnv(schema, { ...validEnv, API_SECRET: 'tiny' });
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(EnvValidationError);
    expect(error).toMatchObject({ name: 'EnvValidationError' });
    expect((error as Error).message).not.toContain('tiny');
    expect((error as EnvValidationError).issues).toEqual([
      { path: 'API_SECRET', message: expect.any(String) },
    ]);
  });

  it('handles undefined and empty secret values without leaking them', () => {
    const error = formatEnvValidationError(
      schema.safeParse({ NODE_ENV: 'test' }).error!,
      {
        source: { API_SECRET: undefined, DATABASE_URL: '' },
      },
    );

    expect(error.message).not.toContain('[redacted]');
  });

  it('uses a custom label in errors', () => {
    expect(() => validateEnv(schema, {}, { label: 'app env' })).toThrow(
      /Invalid app env configuration:/,
    );
  });

  it('supports the single options-object form', () => {
    expect(
      validateEnvOptions({ schema, source: validEnv, label: 'app env' }),
    ).toEqual({
      NODE_ENV: 'test',
      PORT: 3000,
      DATABASE_URL: 'postgres://localhost/test',
      API_SECRET: 'super-secret-value',
    });
  });

  it('omits received values by default', () => {
    const error = formatEnvValidationError(
      schema.safeParse({ ...validEnv, PORT: 0 }).error!,
    );
    expect(error.message).not.toContain('received');
  });

  it('includes received values only when explicitly requested', () => {
    const error = formatEnvValidationError(
      schema.safeParse({ ...validEnv, PORT: 0 }).error!,
      { includeValues: true, source: { ...validEnv, PORT: '0' } },
    );
    expect(error.message).toContain('received: "0"');
  });
});
