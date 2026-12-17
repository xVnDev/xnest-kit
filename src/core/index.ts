/**
 * Shared core types, tokens, and option helpers for xnest-kit subpaths.
 */

export const XNEST_MODULE_OPTIONS = Symbol('XNEST_MODULE_OPTIONS');

export interface XNestModuleOptions {
  readonly enabled?: boolean;
}

export interface XNestAsyncModuleOptions {
  readonly enabled?: boolean;
}

export function defineXNestModuleOptions<T extends XNestModuleOptions>(
  options: T,
): T {
  return options;
}

export function defineXNestAsyncModuleOptions<
  T extends XNestAsyncModuleOptions,
>(options: T): T {
  return options;
}

export { bootstrapXNestApp } from './bootstrap.js';
export {
  DEFAULT_BOOTSTRAP_PORT,
  orderBootstrapSteps,
  resolveBootstrapOptions,
} from './bootstrap.options.js';
export type {
  BootstrapCsrfRoute,
  OrderedBootstrapStep,
  ResolvedBootstrapCsrfOptions,
  ResolvedBootstrapOptions,
  XNestBootstrapContext,
  XNestBootstrapCsrfOptions,
  XNestBootstrapOptions,
  XNestBootstrapStep,
} from './bootstrap.options.js';
export {
  isXNestSetupPhase,
  XNEST_BOOTSTRAP_OPTIONS,
  XNEST_BOOTSTRAP_STEPS,
  XNEST_SETUP_ORDER,
} from './tokens.js';
export type { XNestSetupPhase } from './tokens.js';
