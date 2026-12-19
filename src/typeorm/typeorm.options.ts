import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { z } from 'zod';

import {
  createConfigNamespace,
  withDefaultNamespace,
  type ConfigNamespace,
} from '../common/config.js';
import { zodBooleanEnv, zodCsvEnv, zodIntegerEnv } from '../common/env.js';

/** Environment shape accepted by the TypeORM config resolver. */
export type TypeormEnv = NodeJS.ProcessEnv;

const envSchema = z.object({
  DATABASE_TYPE: z.string().min(1).default('postgres'),
  DATABASE_URL: z.string().min(1).optional(),
  DATABASE_URLS: zodCsvEnv.optional(),
  DATABASE_SYNCHRONIZE: zodBooleanEnv.default(false),
  DATABASE_LOGGING: zodBooleanEnv.default(false),
  DATABASE_AUTO_LOAD_ENTITIES: zodBooleanEnv.default(false),
  DATABASE_RETRY_ATTEMPTS: zodIntegerEnv.default(10),
  DATABASE_RETRY_DELAY: zodIntegerEnv.default(3000),
  DATABASE_MANUAL_INITIALIZATION: zodBooleanEnv.default(false),
  DATABASE_SSL: zodBooleanEnv.default(false),
});

/**
 * Resolves full {@link TypeOrmModuleOptions} from env defaults and overrides.
 *
 * Zod validates env values and supplies defaults at runtime: an invalid value
 * throws a `ZodError` rather than being trimmed or silently replaced.
 * `DATABASE_URLS` takes precedence over `DATABASE_URL`; its first entry is the
 * primary connection and the rest become `replication.slaves`. Caller options
 * are applied last and therefore win over env-resolved values.
 *
 * @param options - Caller overrides applied on top of env defaults.
 * @param env - Environment source to read from.
 * @returns Resolved TypeORM module options.
 * @throws {z.ZodError} When an environment value is present but invalid.
 */
function resolveDefaults(
  options: Partial<TypeOrmModuleOptions>,
  env: TypeormEnv,
): TypeOrmModuleOptions {
  const parsed = envSchema.parse(env);
  const urls = parsed.DATABASE_URLS ?? [];
  const primaryUrl = urls[0] ?? parsed.DATABASE_URL;
  const replicas = urls.slice(1);

  return {
    type: parsed.DATABASE_TYPE as TypeOrmModuleOptions['type'],
    ...(primaryUrl ? { url: primaryUrl } : {}),
    ssl: parsed.DATABASE_SSL,
    ...(primaryUrl && replicas.length > 0
      ? {
          replication: {
            master: { url: primaryUrl },
            slaves: replicas.map((url) => ({ url })),
          },
        }
      : {}),
    synchronize: parsed.DATABASE_SYNCHRONIZE,
    logging: parsed.DATABASE_LOGGING,
    autoLoadEntities: parsed.DATABASE_AUTO_LOAD_ENTITIES,
    retryAttempts: parsed.DATABASE_RETRY_ATTEMPTS,
    retryDelay: parsed.DATABASE_RETRY_DELAY,
    manualInitialization: parsed.DATABASE_MANUAL_INITIALIZATION,
    ...options,
  } as unknown as TypeOrmModuleOptions;
}

type TypeormNamespace = ConfigNamespace<TypeOrmModuleOptions>;

/**
 * Creates a namespaced TypeORM config from env defaults and overrides.
 *
 * The returned `registerAs('typeorm', ...)` factory resolves its options when
 * invoked, so environment values loaded after this call are still observed.
 *
 * @param options - Options merged on top of the env-resolved defaults.
 * @param env - Environment source; defaults to `process.env`.
 * @returns A namespaced config with `KEY` and `asProvider()`.
 * @throws {z.ZodError} When an environment value is present but invalid.
 */
export const resolveConfig = (
  options: Partial<TypeOrmModuleOptions> = {},
  env: TypeormEnv = process.env,
): TypeormNamespace =>
  createConfigNamespace('typeorm', () => resolveDefaults(options, env));

/** Callable config that also exposes the default namespace's `KEY`/`asProvider()`. */
export type TypeormConfig = typeof resolveConfig & TypeormNamespace;

const defaultNamespace = resolveConfig();

/**
 * TypeORM configuration for `xnest-kit/typeorm`.
 *
 * Calling it creates a new namespace; the static `KEY`/`asProvider()` belong
 * to the default namespace.
 *
 * @example
 * ```ts
 * TypeOrmModule.forRootAsync(typeormConfig.asProvider());
 * ```
 *
 * @example
 * ```ts
 * TypeOrmModule.forRootAsync(typeormConfig().asProvider());
 * ```
 *
 * @example
 * ```ts
 * TypeOrmModule.forRootAsync(typeormConfig({ logging: true }).asProvider());
 * ```
 */
export const typeormConfig: TypeormConfig = withDefaultNamespace(
  resolveConfig,
  defaultNamespace,
);
