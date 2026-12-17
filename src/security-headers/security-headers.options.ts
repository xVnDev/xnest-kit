import type { HelmetOptions } from 'helmet';

type AdditiveHelmetOptions = Omit<
  HelmetOptions,
  | 'strictTransportSecurity'
  | 'noSniff'
  | 'dnsPrefetchControl'
  | 'ieNoOpen'
  | 'frameguard'
  | 'permittedCrossDomainPolicies'
  | 'hidePoweredBy'
  | 'xssFilter'
>;

export interface XNestSecurityHeadersOptions {
  /** Apply headers unless explicitly disabled. Defaults to true. */
  readonly enabled?: boolean;
  /** Explicit no-op switch for controlled cases. Defaults to false. */
  readonly disabled?: boolean;
  /** Environment source for env-aware behavior; defaults to `process.env`. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** Override helmet's HSTS setting; production enables it by default. */
  readonly hsts?: HelmetOptions['hsts'];
  /**
   * Override helmet's CSP. The default allows Scalar's jsDelivr bundle and the
   * inline bootstrap script needed by `ui: 'scalar'`.
   */
  readonly contentSecurityPolicy?: HelmetOptions['contentSecurityPolicy'];
  readonly referrerPolicy?: HelmetOptions['referrerPolicy'];
  readonly xFrameOptions?: HelmetOptions['xFrameOptions'];
  /** Advanced helmet options merged into the resolved configuration. */
  readonly overrides?: AdditiveHelmetOptions;
}

export interface ResolvedSecurityHeadersOptions {
  readonly enabled: boolean;
  readonly helmet: HelmetOptions;
}

export function resolveSecurityHeadersOptions(
  options: XNestSecurityHeadersOptions = {},
): ResolvedSecurityHeadersOptions {
  const env = options.env ?? process.env;
  const isProduction = env.NODE_ENV === 'production';
  const overrides = options.overrides ?? {};

  return {
    enabled: options.enabled !== false && options.disabled !== true,
    helmet: {
      ...overrides,
      contentSecurityPolicy: options.contentSecurityPolicy ??
        overrides.contentSecurityPolicy ?? {
          directives: {
            'script-src': [
              "'self'",
              'https://cdn.jsdelivr.net',
              "'unsafe-inline'",
            ],
          },
        },
      hsts: options.hsts ?? overrides.hsts ?? isProduction,
      referrerPolicy: options.referrerPolicy ??
        overrides.referrerPolicy ?? { policy: 'no-referrer' },
      xFrameOptions: options.xFrameOptions ??
        overrides.xFrameOptions ?? { action: 'deny' },
    },
  };
}
