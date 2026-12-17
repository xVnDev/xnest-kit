/** Public tokens and canonical setup phases used by `bootstrapXNestApp`. */

export const XNEST_BOOTSTRAP_OPTIONS = Symbol('XNEST_BOOTSTRAP_OPTIONS');
export const XNEST_BOOTSTRAP_STEPS = Symbol('XNEST_BOOTSTRAP_STEPS');

/** Stable execution order for bootstrap setup phases. */
export const XNEST_SETUP_ORDER = Object.freeze([
  'securityHeaders',
  'cors',
  'csrf',
  'pipes',
  'filters',
  'interceptors',
  'custom',
  'swagger',
  'shutdownHooks',
] as const);

export type XNestSetupPhase = (typeof XNEST_SETUP_ORDER)[number];

export function isXNestSetupPhase(value: unknown): value is XNestSetupPhase {
  return (
    typeof value === 'string' &&
    (XNEST_SETUP_ORDER as readonly string[]).includes(value)
  );
}
