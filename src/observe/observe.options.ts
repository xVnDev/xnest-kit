import type { ObserveOptions } from '@nestjs/observe';
import { z } from 'zod';

import {
  createConfigNamespace,
  withDefaultNamespace,
  type ConfigNamespace,
} from '../common/config.js';
import { zodBooleanEnv, zodIntegerEnv } from '../common/env.js';

/** Environment shape accepted by the Observe config resolver. */
export type ObserveEnv = NodeJS.ProcessEnv;

const envSchema = z.object({
  OBSERVE_ENABLED: zodBooleanEnv.default(true),
  OBSERVE_APP_KEY: z.string().min(1).optional(),
  OBSERVE_APP_SECRET: z.string().min(1).optional(),
  OBSERVE_SERVICE_ID: z.string().min(1).max(100).default('xnest-kit-app'),
  OBSERVE_SERVICE_VERSION: z.string().min(1).max(50).optional(),
  OBSERVE_ENDPOINT: z.string().min(1).default('https://observe-api.nestjs.com'),
  OBSERVE_FLUSH_INTERVAL: zodIntegerEnv.default(5000),
  OBSERVE_SHUTDOWN_FLUSH_TIMEOUT: zodIntegerEnv.default(2000),
  OBSERVE_RUNTIME_METRICS: zodBooleanEnv.default(true),
  OBSERVE_RUNTIME_METRICS_INTERVAL: zodIntegerEnv.default(60000),
  OBSERVE_FORWARD_LOGS: zodBooleanEnv.default(false),
  OBSERVE_DEBUG: zodBooleanEnv.default(false),
});

/**
 * Resolves {@link ObserveOptions} from env defaults and overrides.
 *
 * Credentials are passed through only when set; the Observe SDK can also read
 * `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` itself. `serviceId` defaults to
 * `xnest-kit-app`, so set `OBSERVE_SERVICE_ID` (or override it) for a real
 * service. Caller options are applied last.
 */
function resolveDefaults(
  options: Partial<ObserveOptions>,
  env: ObserveEnv,
): ObserveOptions {
  const parsed = envSchema.parse(env);

  return {
    enabled: parsed.OBSERVE_ENABLED,
    ...(parsed.OBSERVE_APP_KEY === undefined
      ? {}
      : { appKey: parsed.OBSERVE_APP_KEY }),
    ...(parsed.OBSERVE_APP_SECRET === undefined
      ? {}
      : { appSecret: parsed.OBSERVE_APP_SECRET }),
    serviceId: parsed.OBSERVE_SERVICE_ID,
    ...(parsed.OBSERVE_SERVICE_VERSION === undefined
      ? {}
      : { serviceVersion: parsed.OBSERVE_SERVICE_VERSION }),
    endpoint: parsed.OBSERVE_ENDPOINT,
    flushInterval: parsed.OBSERVE_FLUSH_INTERVAL,
    shutdownFlushTimeout: parsed.OBSERVE_SHUTDOWN_FLUSH_TIMEOUT,
    runtimeMetrics: parsed.OBSERVE_RUNTIME_METRICS,
    runtimeMetricsInterval: parsed.OBSERVE_RUNTIME_METRICS_INTERVAL,
    forwardLogs: parsed.OBSERVE_FORWARD_LOGS,
    debug: parsed.OBSERVE_DEBUG,
    ...options,
  };
}

/** Creates a namespaced Observe config from env defaults and overrides. */
export const resolveConfig = (
  options: Partial<ObserveOptions> = {},
  env: ObserveEnv = process.env,
): ConfigNamespace<ObserveOptions> =>
  createConfigNamespace('observe', () => resolveDefaults(options, env));

/** Callable config that also exposes the default namespace's `KEY`/`asProvider()`. */
export type ObserveConfig = typeof resolveConfig &
  ConfigNamespace<ObserveOptions>;

const defaultNamespace = resolveConfig();

/**
 * Observe configuration for `xnest-kit/observe`.
 *
 * @example
 * ```ts
 * ObserveModule.forRootAsync(observeConfig.asProvider());
 * ```
 */
export const observeConfig: ObserveConfig = withDefaultNamespace(
  resolveConfig,
  defaultNamespace,
);
