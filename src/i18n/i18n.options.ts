import type { I18nModuleOptions } from '@nestjs/i18n';
import { JsonI18nLoader } from '@nestjs/i18n';
import { z } from 'zod';

import {
  createConfigNamespace,
  withDefaultNamespace,
  type ConfigNamespace,
} from '../common/config.js';
import { zodBooleanEnv, zodCsvEnv } from '../common/env.js';

/** Environment shape accepted by the i18n config resolver. */
export type I18nEnv = NodeJS.ProcessEnv;

const envSchema = z.object({
  I18N_PATH: z.string().min(1).default('i18n'),
  I18N_WATCH: zodBooleanEnv.default(false),
  I18N_DEFAULT_LOCALE: z.string().min(1).default('en'),
  I18N_SUPPORTED_LOCALES: zodCsvEnv.optional(),
  I18N_MISSING_KEY: z
    .enum(['fallback', 'key', 'empty', 'throw'])
    .default('fallback'),
  I18N_LOG_MISSING_KEYS: z.enum(['once', 'always', 'never']).default('once'),
  I18N_RESPONSE_HEADERS: zodBooleanEnv.default(true),
});

/**
 * Resolves {@link I18nModuleOptions} from env defaults and overrides.
 *
 * The default loader reads `<I18N_PATH>/<locale>/<namespace>.json`. Pass an
 * absolute `path` through the `loader` override when catalogs are bundled in a
 * build output; the env default is relative to `process.cwd()`.
 */
function resolveDefaults(
  options: Partial<I18nModuleOptions>,
  env: I18nEnv,
): I18nModuleOptions {
  const parsed = envSchema.parse(env);

  return {
    loader: new JsonI18nLoader({
      path: parsed.I18N_PATH,
      watch: parsed.I18N_WATCH,
    }),
    defaultLocale: parsed.I18N_DEFAULT_LOCALE,
    ...(parsed.I18N_SUPPORTED_LOCALES === undefined
      ? {}
      : { supportedLocales: parsed.I18N_SUPPORTED_LOCALES }),
    missingKey: parsed.I18N_MISSING_KEY,
    logMissingKeys: parsed.I18N_LOG_MISSING_KEYS,
    responseHeaders: parsed.I18N_RESPONSE_HEADERS,
    ...options,
  };
}

/** Creates a namespaced i18n config from env defaults and overrides. */
export const resolveConfig = (
  options: Partial<I18nModuleOptions> = {},
  env: I18nEnv = process.env,
): ConfigNamespace<I18nModuleOptions> =>
  createConfigNamespace('i18n', () => resolveDefaults(options, env));

/** Callable config that also exposes the default namespace's `KEY`/`asProvider()`. */
export type I18nConfig = typeof resolveConfig &
  ConfigNamespace<I18nModuleOptions>;

const defaultNamespace = resolveConfig();

/**
 * I18n configuration for `xnest-kit/i18n`.
 *
 * @example
 * ```ts
 * I18nModule.forRootAsync(i18nConfig.asProvider());
 * ```
 */
export const i18nConfig: I18nConfig = withDefaultNamespace(
  resolveConfig,
  defaultNamespace,
);
