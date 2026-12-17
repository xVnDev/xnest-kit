import { z } from 'zod';

import { createEnvSchema } from './env.validator.js';

/** App-level env shape and defaults. */
export const appEnvPreset = {
  APP_NAME: z.string().min(1).default('xnest-app'),
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
} satisfies z.ZodRawShape;

/** Database env shape and defaults. */
export const dbEnvPreset = {
  DATABASE_URL: z
    .url()
    .default('postgres://postgres:postgres@localhost:5432/app'),
  DATABASE_POOL_SIZE: z.coerce.number().int().positive().default(10),
} satisfies z.ZodRawShape;

/** Redis/Valkey env shape and defaults. */
export const redisEnvPreset = {
  REDIS_URL: z.url().default('redis://localhost:6379'),
  REDIS_TLS: z.enum(['true', 'false']).default('false'),
} satisfies z.ZodRawShape;

/** Mail env shape and defaults. */
export const mailEnvPreset = {
  MAIL_FROM: z.email().default('no-reply@example.com'),
  MAIL_HOST: z.string().min(1).default('localhost'),
  MAIL_PORT: z.coerce.number().int().positive().default(587),
} satisfies z.ZodRawShape;

/** Auth env shape and defaults. */
export const authEnvPreset = {
  AUTH_SECRET: z.string().min(8).default('development-secret'),
  AUTH_EXPIRES_IN: z.string().min(1).default('1h'),
} satisfies z.ZodRawShape;

/** All built-in env groups, keyed by preset name. */
export const envPresets = {
  app: appEnvPreset,
  db: dbEnvPreset,
  redis: redisEnvPreset,
  mail: mailEnvPreset,
  auth: authEnvPreset,
} as const;

export type EnvPresetName = keyof typeof envPresets;

export const defaultEnvPresetNames = [
  'app',
  'db',
  'redis',
  'mail',
  'auth',
] as const satisfies ReadonlyArray<EnvPresetName>;

/** Compose selected preset groups into one Zod env schema. */
export function createPresetEnvSchema<
  Names extends ReadonlyArray<EnvPresetName>,
>(names?: Names) {
  const selected = names ?? defaultEnvPresetNames;
  const shape: z.ZodRawShape = {};
  for (const name of selected) {
    Object.assign(shape, envPresets[name]);
  }
  return createEnvSchema(shape);
}
