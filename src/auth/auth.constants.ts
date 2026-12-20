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
