/**
 * xnest-kit public API root.
 * Subpaths are also available as direct package imports.
 */

export { XNEST_MODULE_OPTIONS } from './core/index.js';
export type {
  XNestAsyncModuleOptions,
  XNestModuleOptions,
} from './core/index.js';
export {
  defineXNestAsyncModuleOptions,
  defineXNestModuleOptions,
} from './core/index.js';
export {
  bootstrapXNestApp,
  orderBootstrapSteps,
  resolveBootstrapOptions,
  XNEST_BOOTSTRAP_OPTIONS,
  XNEST_BOOTSTRAP_STEPS,
  XNEST_SETUP_ORDER,
} from './core/index.js';
export type {
  OrderedBootstrapStep,
  ResolvedBootstrapCsrfOptions,
  ResolvedBootstrapOptions,
  XNestBootstrapContext,
  XNestBootstrapCsrfOptions,
  XNestBootstrapOptions,
  XNestBootstrapStep,
  XNestSetupPhase,
} from './core/index.js';
export {
  XNEST_CONFIG,
  XNestConfigModule,
  XNestConfigService,
} from './config/index.js';
export type {
  EnvPresetName,
  EnvRecord,
  EnvSchema,
  EnvValidationErrorOptions,
  EnvValidationIssue,
  InferEnv,
  ValidateEnvOptions,
  XNestConfigModuleAsyncOptions,
  XNestConfigModuleOptions,
} from './config/index.js';
export {
  appEnvPreset,
  authEnvPreset,
  createPresetEnvSchema,
  dbEnvPreset,
  defaultEnvPresetNames,
  envPresets,
  mailEnvPreset,
  redisEnvPreset,
} from './config/index.js';
export {
  buildPinoOptions,
  createHttpLoggingMiddleware,
  createPinoLogger,
  XNEST_LOGGER,
  XNEST_LOGGER_OPTIONS,
  XNEST_LOGGER_RESOLVED_OPTIONS,
  XNestLoggerMiddleware,
  XNestLoggerModule,
  XNestLoggerService,
} from './logger/index.js';
export type {
  ResolvedLoggerOptions,
  XNestLoggerModuleAsyncOptions,
  XNestLoggerModuleOptions,
  XNestLoggerOptions,
} from './logger/index.js';

export * as auth from './auth/index.js';
export * as cache from './cache/index.js';
export * as common from './common/index.js';
export * as config from './config/index.js';
export * as core from './core/index.js';
export * as csrf from './csrf/index.js';
export * as integrations from './integrations/index.js';
export * as i18n from './i18n/index.js';
export * as logger from './logger/index.js';
export * as mail from './mail/index.js';
export * as observe from './observe/index.js';
export * as queue from './queue/index.js';
export * as rateLimit from './rate-limit/index.js';
export * as security from './security/index.js';
export * as securityHeaders from './security-headers/index.js';
export * as storage from './storage/index.js';
export * as swagger from './swagger/index.js';
export * as templates from './templates/index.js';
export * as typeorm from './typeorm/index.js';
