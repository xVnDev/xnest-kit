/** Placeholder module options. */
export interface XNestModuleOptions {
  readonly enabled?: boolean;
}

export function registerCommon(
  options: XNestModuleOptions,
): XNestModuleOptions {
  return options;
}

export { zodBooleanEnv, zodCsvEnv, zodIntegerEnv } from './env.js';
