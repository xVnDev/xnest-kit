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
