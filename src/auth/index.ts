/**
 * Public API for `xnest-kit/auth`.
 *
 * This barrel re-exports the dynamic module, configuration helpers, TypeORM
 * entities/stores, user services, credential providers, handlers, DTO schemas,
 * and NestJS authentication provider base classes needed to compose a custom
 * authentication setup.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/authorization.md
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/fundamentals/dynamic-modules.md
 */

export { XNestAuthModule } from './auth.module.js';
export { authConfig, resolveConfig } from './auth.options.js';
export type {
  AuthConfig,
  AuthEnv,
  ResolvedPasswordBreachOptions,
  ResolvedXNestAuthModuleOptions,
  XNestAuthModuleOptions,
  XNestPasswordBreachOptions,
} from './auth.options.js';
export {
  XNEST_AUTH_OPTIONS,
  XNEST_PASSWORD_BREACH_CACHE_PREFIX,
  XNEST_PASSWORD_BREACH_HTTP_CLIENT,
} from './auth.constants.js';

export {
  AuthenticationProvider,
  ApiKeyProvider,
  SessionCookieProvider,
  JwtBearerProvider,
} from '@nestjs/authentication';
export { github, google, microsoft } from '@nestjs/authentication';

export * from './entities/index.js';
export * from './interfaces/user.interface.js';
export { ApiKeyEntity } from './entities/api-key.entity.js';
export * from './dto/auth.schemas.js';

export { UsersService } from './services/users.service.js';
export { CredentialsService } from './services/credentials.service.js';
export {
  PasswordBreachService,
  type PasswordBreachResult,
} from './services/password-breach.service.js';
export { EmailVerificationHandlerImpl } from './services/email-verification.handler.js';
export { PasswordResetHandlerImpl } from './services/password-reset.handler.js';
export { MagicLinkHandlerImpl } from './services/magic-link.handler.js';
export { OidcAccountResolverImpl } from './services/oidc-account.resolver.js';

export { SessionCookieAuthProvider } from './providers/session-cookie.provider.js';
export { JwtBearerAuthProvider } from './providers/jwt-bearer.provider.js';
export { TypeormApiKeyProvider } from './providers/api-key.provider.js';

export {
  AUTH_TYPEORM_STORES,
  TypeormEmailTokenStore,
  TypeormHandoffStore,
  TypeormMagicLinkCodeStore,
  TypeormMagicLinkStore,
  TypeormMfaStore,
  TypeormOidcStateStore,
  TypeormPasskeyStore,
  TypeormRefreshTokenStore,
  TypeormSessionStore,
} from './stores/index.js';
