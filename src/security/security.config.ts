import type {
  CorsOptions,
  CorsOptionsDelegate,
  CsrfProtectionOptions,
  SecurityHeadersOptions,
} from '@nestjs/common';

/**
 * App-level security settings.
 *
 * `headers` and `cors` always have resolved values and are passed to Nest's
 * `app.useSecurityHeaders()` and `app.enableCors()`. `csrf` is passed to
 * `app.enableCsrfProtection()` only when defined; CSRF stays off by default.
 * There is no bootstrap helper: call these hooks on the application yourself.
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
 * Use the static value or call it with overrides, then pass the resolved
 * fields to Nest's own hooks. Security headers and CORS are on by default
 * (CORS uses Nest's defaults); CSRF is opt-in via `securityConfig({ csrf: {} })`.
 * Omit the hooks entirely to skip all three settings.
 *
 * @example
 * ```ts
 * import { NestFactory } from '@nestjs/core';
 * import { securityConfig } from 'xnest-kit/security';
 *
 * const app = await NestFactory.create(AppModule);
 * const security = securityConfig({
 *   csrf: { trustedOrigins: ['https://admin.example.com'] },
 * });
 * app.useSecurityHeaders(security.headers);
 * app.enableCors(security.cors);
 * if (security.csrf) app.enableCsrfProtection(security.csrf);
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
