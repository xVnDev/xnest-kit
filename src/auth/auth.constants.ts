/**
 * Injection tokens for the `xnest-kit/auth` package.
 *
 * These tokens let application providers and overridden handlers resolve the
 * final auth configuration after environment parsing and option overrides.
 *
 * @see https://docs.nestjs.com/fundamentals/custom-providers.md
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/authorization.md
 */

/**
 * DI token holding the resolved {@link ResolvedXNestAuthModuleOptions}.
 *
 * @see https://docs.nestjs.com/fundamentals/custom-providers.md
 * @see https://docs.nestjs.com/application/configuration.md
 */
export const XNEST_AUTH_OPTIONS = Symbol('XNEST_AUTH_OPTIONS');

/**
 * Name of the `@nestjs/http-client` instance used for breached-password lookups.
 *
 * @see https://docs.nestjs.com/application/http-client#named-clients
 */
export const XNEST_PASSWORD_BREACH_HTTP_CLIENT = 'xnest_auth_password_breach';

/**
 * Prefix for cache keys holding Pwned Passwords prefix-range responses.
 *
 * @see https://docs.nestjs.com/data/caching.md
 */
export const XNEST_PASSWORD_BREACH_CACHE_PREFIX = 'xnest:auth:password-breach:';
