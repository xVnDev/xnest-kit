import type {
  CorsOptions,
  CorsOptionsDelegate,
  CsrfProtectionOptions,
  SecurityHeadersOptions,
} from '@nestjs/common';

/**
 * App-level security settings.
 *
 * `headers` and `cors` always have resolved values and configure Nest's
 * `app.useSecurityHeaders()` and `app.enableCors()`. `csrf` configures
 * `app.enableCsrfProtection()` and is undefined until enabled.
 *
 * @see https://docs.nestjs.com/security/helmet
 * @see https://docs.nestjs.com/security/cors
 * @see https://docs.nestjs.com/security/csrf
 */
export interface SecurityOptions {
  /** Security headers applied by `useSecurityHeaders()`. */
  readonly headers: SecurityHeadersOptions;
  /** CORS options for `enableCors()`; Nest defaults apply when empty. */
  readonly cors: CorsOptions | CorsOptionsDelegate<unknown>;
  /** CSRF options for `enableCsrfProtection()`; opt-in with `{}`. */
  readonly csrf?: CsrfProtectionOptions;
}

/**
 * `SecurityOptions` extended with a callable form that re-resolves defaults.
 * Overrides are partial; use the value directly or call it with overrides.
 *
 * @see https://docs.nestjs.com/security/helmet#configuring-headers
 */
export type SecurityConfig = SecurityOptions &
  ((options?: Partial<SecurityOptions>) => SecurityOptions);

/**
 * Resolve security options from caller overrides.
 *
 * The default CSP extends Nest's `scriptSrc` with jsDelivr and inline scripts
 * so Scalar's CDN UI works out of the box. HSTS stays production-only, and
 * `Referrer-Policy`/`X-Frame-Options` keep the package's stricter defaults.
 *
 * @param options Caller overrides; unspecified values use the defaults above.
 * @returns Fully resolved SecurityOptions.
 * @see https://docs.nestjs.com/security/helmet#content-security-policy
 */
export function resolveSecurityConfig(
  options: Partial<SecurityOptions> = {},
): SecurityOptions {
  if (typeof options.cors === 'boolean') {
    throw new TypeError('Security CORS must be an options object or delegate.');
  }
  const headers: SecurityHeadersOptions = {
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'", 'https://cdn.jsdelivr.net', "'unsafe-inline'"],
      },
    },
    strictTransportSecurity: process.env.NODE_ENV === 'production',
    referrerPolicy: { policy: 'no-referrer' },
    xFrameOptions: { action: 'deny' },
    ...options.headers,
  };
  const cors: CorsOptions | CorsOptionsDelegate<unknown> =
    typeof options.cors === 'function' ? options.cors : { ...options.cors };
  const csrf = options.csrf ? { ...options.csrf } : undefined;

  return {
    headers,
    cors,
    ...(csrf ? { csrf } : {}),
  };
}

/**
 * Ready-to-use security configuration, also callable as a resolver.
 *
 * Passing the config to `bootstrapXNestApp` enables the configured hooks;
 * `security: false` skips them. Security headers and CORS are on by default
 * (CORS uses Nest's defaults); CSRF is opt-in via `securityConfig({ csrf: {} })`.
 *
 * @example
 * ```ts
 * import { bootstrapXNestApp, securityConfig } from 'xnest-kit';
 *
 * await bootstrapXNestApp({
 *   module: AppModule,
 *   security: securityConfig({
 *     csrf: { trustedOrigins: ['https://admin.example.com'] },
 *   }),
 * });
 * ```
 *
 * @see https://docs.nestjs.com/security/helmet
 * @see https://docs.nestjs.com/security/cors
 * @see https://docs.nestjs.com/security/csrf
 */
export const securityConfig = Object.assign(
  resolveSecurityConfig,
  resolveSecurityConfig(),
) as SecurityConfig;
