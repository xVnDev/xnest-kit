import type { XNestModuleOptions } from '../core/index.js';

/** Placeholder integrations subpath API. No external integration is wired. */

export function registerIntegration(
  options: XNestModuleOptions,
): XNestModuleOptions {
  return options;
}
