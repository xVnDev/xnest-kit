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
import { AuthUsersService } from './services/auth-users.service.js';
import { AuthPasswordService } from './services/auth-password.service.js';
import { AuthEmailVerificationHandler } from './services/auth-email-verification.handler.js';
import { AuthPasswordResetHandler } from './services/auth-password-reset.handler.js';
import { AuthMagicLinkHandler } from './services/auth-magic-link.handler.js';
import { AuthOidcAccountResolver } from './services/auth-oidc-account.resolver.js';
import { SessionAuthProvider } from './providers/session-auth.provider.js';
import { JwtAuthProvider } from './providers/jwt-auth.provider.js';
import { ApiKeyAuthProvider } from './providers/api-key-auth.provider.js';
import { AuthController } from './controllers/auth.controller.js';
import { AuthTokenController } from './controllers/auth-token.controller.js';
import { AuthPasswordController } from './controllers/auth-password.controller.js';
import { AuthEmailController } from './controllers/auth-email.controller.js';
import { AuthMfaController } from './controllers/auth-mfa.controller.js';
import { AuthMagicLinkController } from './controllers/auth-magic-link.controller.js';
import { AuthOidcController } from './controllers/auth-oidc.controller.js';
import { AuthApiKeyController } from './controllers/auth-api-key.controller.js';
import { TypeormSessionStore } from './stores/typeorm-session.store.js';
import { TypeormRefreshTokenStore } from './stores/typeorm-refresh-token.store.js';
import { TypeormEmailTokenStore } from './stores/typeorm-email-token.store.js';
import { TypeormMfaStore } from './stores/typeorm-mfa.store.js';
import { TypeormMagicLinkStore } from './stores/typeorm-magic-link.store.js';
import { TypeormMagicLinkCodeStore } from './stores/typeorm-magic-link-code.store.js';
import { TypeormOidcStateStore } from './stores/typeorm-oidc-state.store.js';
import { TypeormHandoffStore } from './stores/typeorm-handoff.store.js';
import { TypeormPasskeyStore } from './stores/typeorm-passkey.store.js';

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
      ...providerIf(wantsEmailVerification, AuthEmailVerificationHandler),
      ...providerIf(wantsPasswordReset, AuthPasswordResetHandler),
      ...providerIf(wantsMagicLink, AuthMagicLinkHandler),
      ...providerIf(wantsOidc, AuthOidcAccountResolver),
    ];

    const authProviderProviders: Provider[] = [
      ...providerIf(Boolean(wantsSession), SessionAuthProvider),
      ...providerIf(Boolean(wantsJwt), JwtAuthProvider),
      ...providerIf(Boolean(wantsApiKey) && resolved.useTypeormStores, ApiKeyAuthProvider),
    ];

    const controllers = resolved.enableControllers
      ? [
          AuthController,
          ...controllerIf(Boolean(authOpts.accessToken), AuthTokenController),
          ...controllerIf(wantsPasswordReset, AuthPasswordController),
          ...controllerIf(wantsEmailVerification, AuthEmailController),
          ...controllerIf(wantsMfa, AuthMfaController),
          ...controllerIf(wantsMagicLink, AuthMagicLinkController),
          ...controllerIf(wantsOidc, AuthOidcController),
          ...controllerIf(wantsApiKey && resolved.useTypeormStores, AuthApiKeyController),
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
        AuthUsersService,
        AuthPasswordService,
        ...storeProviders,
        ...handlerProviders,
        ...authProviderProviders,
      ],
      exports: [
        XNEST_AUTH_OPTIONS,
        AuthUsersService,
        AuthPasswordService,
        AuthenticationModule,
        AuthorizationModule,
        ...(wantsApiKey && resolved.useTypeormStores ? [ApiKeyAuthProvider] : []),
      ],
    };
  }
}
