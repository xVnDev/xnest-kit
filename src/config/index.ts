export type {
  EnvRecord,
  EnvSchema,
  EnvValidationErrorOptions,
  EnvValidationIssue,
  InferEnv,
  ValidateEnvOptions,
  XNestConfigModuleAsyncOptions,
  XNestConfigModuleOptions,
} from './config.types.js';
export {
  XNEST_CONFIG,
  XNestConfigModule,
  XNestConfigService,
} from './config.module.js';
export {
  createEnvSchema,
  EnvValidationError,
  formatEnvValidationError,
  validateEnv,
  validateEnvOptions,
} from './env.validator.js';
export type { EnvPresetName } from './presets.js';
export {
  appEnvPreset,
  authEnvPreset,
  createPresetEnvSchema,
  dbEnvPreset,
  defaultEnvPresetNames,
  envPresets,
  mailEnvPreset,
  redisEnvPreset,
} from './presets.js';
