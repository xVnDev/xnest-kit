import type { BullRootModuleOptions } from '@nestjs/bullmq';
import { z } from 'zod';

import {
  createConfigNamespace,
  withDefaultNamespace,
  type ConfigNamespace,
} from '../common/config.js';
import { zodBooleanEnv, zodIntegerEnv } from '../common/env.js';

/** Environment shape accepted by the queue config resolver. */
export type QueueEnv = NodeJS.ProcessEnv;

const envSchema = z.object({
  QUEUE_REDIS_HOST: z.string().min(1).default('localhost'),
  QUEUE_REDIS_PORT: zodIntegerEnv.default(6379),
  QUEUE_REDIS_USERNAME: z.string().min(1).optional(),
  QUEUE_REDIS_PASSWORD: z.string().min(1).optional(),
  QUEUE_REDIS_DB: zodIntegerEnv.optional(),
  QUEUE_PREFIX: z.string().min(1).optional(),
  QUEUE_MANUAL_REGISTRATION: zodBooleanEnv.default(false),
});

/**
 * Resolves {@link BullRootModuleOptions} from env defaults and overrides.
 *
 * The connection is BullMQ's shared root connection. Queue names and processors
 * stay with `BullModule.registerQueue()`; a caller override of `connection`
 * replaces the whole env-derived connection object.
 */
function resolveDefaults(
  options: Partial<BullRootModuleOptions>,
  env: QueueEnv,
): BullRootModuleOptions {
  const parsed = envSchema.parse(env);

  return {
    connection: {
      host: parsed.QUEUE_REDIS_HOST,
      port: parsed.QUEUE_REDIS_PORT,
      ...(parsed.QUEUE_REDIS_USERNAME === undefined
        ? {}
        : { username: parsed.QUEUE_REDIS_USERNAME }),
      ...(parsed.QUEUE_REDIS_PASSWORD === undefined
        ? {}
        : { password: parsed.QUEUE_REDIS_PASSWORD }),
      ...(parsed.QUEUE_REDIS_DB === undefined
        ? {}
        : { db: parsed.QUEUE_REDIS_DB }),
    },
    ...(parsed.QUEUE_PREFIX === undefined
      ? {}
      : { prefix: parsed.QUEUE_PREFIX }),
    extraOptions: { manualRegistration: parsed.QUEUE_MANUAL_REGISTRATION },
    ...options,
  };
}

/** Creates a namespaced queue config from env defaults and overrides. */
export const resolveConfig = (
  options: Partial<BullRootModuleOptions> = {},
  env: QueueEnv = process.env,
): ConfigNamespace<BullRootModuleOptions> =>
  createConfigNamespace('queue', () => resolveDefaults(options, env));

/** Callable config that also exposes the default namespace's `KEY`/`asProvider()`. */
export type QueueConfig = typeof resolveConfig &
  ConfigNamespace<BullRootModuleOptions>;

const defaultNamespace = resolveConfig();

/**
 * Queue configuration for `xnest-kit/queue`.
 *
 * @example
 * ```ts
 * BullModule.forRootAsync(queueConfig.asProvider());
 * ```
 */
export const queueConfig: QueueConfig = withDefaultNamespace(
  resolveConfig,
  defaultNamespace,
);
