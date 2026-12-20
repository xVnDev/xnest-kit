export { XNestAuthModule } from './auth.module.js';
export { authConfig, resolveConfig } from './auth.options.js';
export type { AuthConfig, AuthEnv, ResolvedXNestAuthModuleOptions, XNestAuthModuleOptions } from './auth.options.js';
export { XNEST_AUTH_OPTIONS } from './auth.constants.js';

export { AuthenticationProvider, ApiKeyProvider, SessionCookieProvider, JwtBearerProvider } from '@nestjs/authentication';
export { github, google, microsoft } from '@nestjs/authentication';

export * from './entities/index.js';
export * from './interfaces/auth-user.interface.js';
export { ApiKeyEntity } from './entities/api-key.entity.js';
export * from './dto/auth.schemas.js';

export { AuthUsersService } from './services/auth-users.service.js';
export { AuthPasswordService } from './services/auth-password.service.js';
export { AuthEmailVerificationHandler } from './services/auth-email-verification.handler.js';
export { AuthPasswordResetHandler } from './services/auth-password-reset.handler.js';
export { AuthMagicLinkHandler } from './services/auth-magic-link.handler.js';
export { AuthOidcAccountResolver } from './services/auth-oidc-account.resolver.js';

export { SessionAuthProvider } from './providers/session-auth.provider.js';
export { JwtAuthProvider } from './providers/jwt-auth.provider.js';
export { ApiKeyAuthProvider } from './providers/api-key-auth.provider.js';

export { TypeormSessionStore } from './stores/typeorm-session.store.js';
export { TypeormRefreshTokenStore } from './stores/typeorm-refresh-token.store.js';
export { TypeormEmailTokenStore } from './stores/typeorm-email-token.store.js';
export { TypeormMfaStore } from './stores/typeorm-mfa.store.js';
export { TypeormMagicLinkStore } from './stores/typeorm-magic-link.store.js';
export { TypeormMagicLinkCodeStore } from './stores/typeorm-magic-link-code.store.js';
export { TypeormOidcStateStore } from './stores/typeorm-oidc-state.store.js';
export { TypeormHandoffStore } from './stores/typeorm-handoff.store.js';
export { TypeormPasskeyStore } from './stores/typeorm-passkey.store.js';
