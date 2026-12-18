/** Placeholder module options. */
export interface XNestModuleOptions {
  readonly enabled?: boolean;
}

export function forRoot(options: XNestModuleOptions): XNestModuleOptions {
  return options;
}

export function forRootAsync(options: XNestModuleOptions): XNestModuleOptions {
  return options;
}

export function registerQueue(options: XNestModuleOptions): XNestModuleOptions {
  return options;
}
