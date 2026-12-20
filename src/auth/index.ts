export { XNestAuthModule } from './auth.module.js';
export { authConfig, resolveConfig } from './auth.options.js';
export type { AuthConfig, AuthEnv, ResolvedXNestAuthModuleOptions, XNestAuthModuleOptions } from './auth.options.js';
export { XNEST_AUTH_OPTIONS } from './auth.constants.js';

export { AuthenticationProvider, ApiKeyProvider, SessionCookieProvider, JwtBearerProvider } from '@nestjs/authentication';
export { github, google, microsoft } from '@nestjs/authentication';

export * from './entities/index.js';
export * from './interfaces/user.interface.js';
export { ApiKeyEntity } from './entities/api-key.entity.js';
export * from './dto/auth.schemas.js';

export { UsersService } from './services/users.service.js';
export { PasswordService } from './services/password.service.js';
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
} from './stores/typeorm.stores.js';
