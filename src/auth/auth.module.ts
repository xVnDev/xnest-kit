import { Module, type DynamicModule, type Provider, type Type } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AuthenticationModule,
  AuthenticationRegistry,
  TokenService,
  SignInService,
  SessionService,
  PasswordHasher,
} from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';

import { AUTH_TYPEORM_ENTITIES } from './entities/index.js';
import { XNEST_AUTH_OPTIONS } from './auth.constants.js';
import { type ResolvedXNestAuthModuleOptions, resolveConfig } from './auth.options.js';
import { UsersService } from './services/users.service.js';
import { PasswordService } from './services/password.service.js';
import { EmailVerificationHandlerImpl } from './services/email-verification.handler.js';
import { PasswordResetHandlerImpl } from './services/password-reset.handler.js';
import { MagicLinkHandlerImpl } from './services/magic-link.handler.js';
import { OidcAccountResolverImpl } from './services/oidc-account.resolver.js';
import { SessionCookieAuthProvider } from './providers/session-cookie.provider.js';
import { JwtBearerAuthProvider } from './providers/jwt-bearer.provider.js';
import { TypeormApiKeyProvider } from './providers/api-key.provider.js';
import { AuthController } from './controllers/auth.controller.js';
import { TokenController } from './controllers/token.controller.js';
import { PasswordResetController } from './controllers/password-reset.controller.js';
import { EmailVerificationController } from './controllers/email-verification.controller.js';
import { MfaController } from './controllers/mfa.controller.js';
import { MagicLinkController } from './controllers/magic-link.controller.js';
import { OidcController } from './controllers/oidc.controller.js';
import { ApiKeyController } from './controllers/api-key.controller.js';
import {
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

function providerIf(condition: boolean, provider: Provider): Provider[] {
  return condition ? [provider] : [];
}

function controllerIf(condition: boolean, controller: Type<any>): Type<any>[] {
  return condition ? [controller] : [];
}

/**
 * XNest auth module.
 *
 * Composes NestJS Authentication + Authorization modules, TypeORM stores,
 * default handlers/providers, and optional controllers.
 */
@Module({})
export class XNestAuthModule {
  static forRoot(options: Partial<ResolvedXNestAuthModuleOptions> = {}): DynamicModule {
    const resolved = resolveConfig(options)();
    const authOpts = resolved.authentication;

    const wantsSession = (resolved.enableSessionProvider ?? authOpts.session !== undefined) !== false;
    const wantsJwt = (resolved.enableJwtProvider ?? authOpts.accessToken !== undefined) !== false;
    const wantsEmailVerification = authOpts.emailVerification !== undefined;
    const wantsPasswordReset = authOpts.passwordReset !== undefined;
    const wantsMagicLink = authOpts.magicLink !== undefined;
    const wantsOidc = authOpts.oidc !== undefined;
    const wantsMfa = authOpts.mfa !== undefined;
    const wantsRefresh = authOpts.accessToken !== undefined && authOpts.refreshToken !== false;
    const wantsHandoff = authOpts.handoff !== undefined;
    const wantsPasskey = authOpts.passkey !== undefined;
    const wantsApiKey = resolved.enableApiKeyProvider === true;

    const storeProviders: Provider[] = resolved.useTypeormStores
      ? [
          TypeormSessionStore,
          TypeormRefreshTokenStore,
          TypeormEmailTokenStore,
          TypeormMfaStore,
          TypeormMagicLinkStore,
          TypeormMagicLinkCodeStore,
          TypeormOidcStateStore,
          TypeormHandoffStore,
          TypeormPasskeyStore,
        ]
      : [];

    const handlerProviders: Provider[] = [
      ...providerIf(wantsEmailVerification, EmailVerificationHandlerImpl),
      ...providerIf(wantsPasswordReset, PasswordResetHandlerImpl),
      ...providerIf(wantsMagicLink, MagicLinkHandlerImpl),
      ...providerIf(wantsOidc, OidcAccountResolverImpl),
    ];

    const authProviderProviders: Provider[] = [
      ...providerIf(Boolean(wantsSession), SessionCookieAuthProvider),
      ...providerIf(Boolean(wantsJwt), JwtBearerAuthProvider),
      ...providerIf(Boolean(wantsApiKey) && resolved.useTypeormStores, TypeormApiKeyProvider),
    ];

    const controllers = resolved.enableControllers
      ? [
          AuthController,
          ...controllerIf(Boolean(authOpts.accessToken), TokenController),
          ...controllerIf(wantsPasswordReset, PasswordResetController),
          ...controllerIf(wantsEmailVerification, EmailVerificationController),
          ...controllerIf(wantsMfa, MfaController),
          ...controllerIf(wantsMagicLink, MagicLinkController),
          ...controllerIf(wantsOidc, OidcController),
          ...controllerIf(wantsApiKey && resolved.useTypeormStores, ApiKeyController),
        ]
      : [];

    const imports: any[] = [
      AuthenticationModule.forRoot(authOpts),
      ...(resolved.authorization?.enabled === false
        ? []
        : [AuthorizationModule.forRoot(resolved.authorization)]),
      ...(resolved.useTypeormStores ? [TypeOrmModule.forFeature([...AUTH_TYPEORM_ENTITIES])] : []),
    ];

    return {
      module: XNestAuthModule,
      imports,
      controllers,
      providers: [
        { provide: XNEST_AUTH_OPTIONS, useValue: resolved },
        UsersService,
        PasswordService,
        ...storeProviders,
        ...handlerProviders,
        ...authProviderProviders,
      ],
      exports: [
        XNEST_AUTH_OPTIONS,
        UsersService,
        PasswordService,
        AuthenticationModule,
        AuthorizationModule,
        ...(wantsApiKey && resolved.useTypeormStores ? [TypeormApiKeyProvider] : []),
      ],
    };
  }
}
