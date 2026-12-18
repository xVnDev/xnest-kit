/** Placeholder module options. */
export interface XNestModuleOptions {
  readonly enabled?: boolean;
}

export function registerIntegration(
  options: XNestModuleOptions,
): XNestModuleOptions {
  return options;
}
