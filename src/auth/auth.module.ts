/**
 * Dynamic auth module for `xnest-kit`.
 *
 * Composes the official NestJS `@nestjs/authentication` and
 * `@nestjs/authorization` modules with TypeORM-backed stores, default
 * credential providers/handlers, and optional built-in controllers.
 *
 * All `@nestjs/authentication` options are passed through via
 * `authentication`, so applications can enable sessions, JWT access/refresh
 * tokens, password reset, email verification, magic links, OIDC, MFA,
 * passkeys, handoff, and API keys without losing framework features.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/authorization.md
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/fundamentals/dynamic-modules.md
 * @see https://docs.nestjs.com/modules.md
 */

import {
  Module,
  type DynamicModule,
  type Provider,
  type Type,
} from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpClientModule } from '@nestjs/http-client';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';

import { AUTH_TYPEORM_ENTITIES } from './entities/index.js';
import {
  XNEST_AUTH_OPTIONS,
  XNEST_PASSWORD_BREACH_HTTP_CLIENT,
} from './auth.constants.js';
import { type XNestAuthModuleOptions, resolveConfig } from './auth.options.js';
import { UsersService } from './services/users.service.js';
import { CredentialsService } from './services/credentials.service.js';
import { PasswordBreachService } from './services/password-breach.service.js';
import { EmailVerificationHandlerImpl } from './services/email-verification.handler.js';
import { PasswordResetHandlerImpl } from './services/password-reset.handler.js';
import { MagicLinkHandlerImpl } from './services/magic-link.handler.js';
import { OidcAccountResolverImpl } from './services/oidc-account.resolver.js';
import { SessionCookieAuthProvider } from './providers/session-cookie.provider.js';
import { JwtBearerAuthProvider } from './providers/jwt-bearer.provider.js';
import { TypeormApiKeyProvider } from './providers/api-key.provider.js';
import { AuthController } from './controllers/auth.controller.js';
import { TokensController } from './controllers/tokens.controller.js';
import { PasswordResetController } from './controllers/password-reset.controller.js';
import { EmailVerificationController } from './controllers/email-verification.controller.js';
import { MfaController } from './controllers/mfa.controller.js';
import { MagicLinkController } from './controllers/magic-link.controller.js';
import { OidcController } from './controllers/oidc.controller.js';
import { ApiKeyController } from './controllers/api-key.controller.js';
import { SessionsController } from './controllers/sessions.controller.js';
import { PasskeyController } from './controllers/passkey.controller.js';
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
} from './stores/index.js';

/**
 * Returns a provider only when its feature is enabled.
 *
 * @param condition Whether the feature should be registered.
 * @param provider Nest provider class to register conditionally.
 * @returns A one-item provider array when enabled, otherwise an empty array.
 * @see https://docs.nestjs.com/providers.md
 */
function providerIf(condition: boolean, provider: Provider): Provider[] {
  return condition ? [provider] : [];
}

/**
 * Returns a controller only when its feature is enabled.
 *
 * @param condition Whether the route group should be registered.
 * @param controller Nest controller class to register conditionally.
 * @returns A one-item controller array when enabled, otherwise an empty array.
 * @see https://docs.nestjs.com/controllers.md
 */
function controllerIf(condition: boolean, controller: Type<any>): Type<any>[] {
  return condition ? [controller] : [];
}

/**
 * Dynamic module that wires authentication and authorization into an app.
 *
 * Use {@link XNestAuthModule.forRoot} once in the root module. The module reads
 * resolved options from `authConfig`/environment defaults, registers the
 * official Nest auth modules, TypeORM entities/stores, and feature providers
 * only for the options that are enabled.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/authorization.md
 * @see https://docs.nestjs.com/fundamentals/dynamic-modules.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
@Module({})
export class XNestAuthModule {
  /**
   * Creates the dynamic module from xnest-kit and NestJS auth options.
   *
   * @param options Explicit auth options; missing values come from environment
   * variables and built-in defaults. `authentication` is passed directly to
   * `AuthenticationModule.forRoot(...)`.
   * @returns A Nest dynamic module with selected imports, controllers,
   * providers, and exports.
   * @see https://docs.nestjs.com/fundamentals/dynamic-modules.md
   * @see https://docs.nestjs.com/security/authentication.md
   */
  static forRoot(options: XNestAuthModuleOptions = {}): DynamicModule {
    const resolved = resolveConfig(options)();
    const authOpts = resolved.authentication;

    const wantsSession =
      (resolved.enableSessionProvider ?? authOpts.session !== undefined) !==
      false;
    const wantsJwt =
      (resolved.enableJwtProvider ?? authOpts.accessToken !== undefined) !==
      false;
    const wantsEmailVerification = authOpts.emailVerification !== undefined;
    const wantsPasswordReset = authOpts.passwordReset !== undefined;
    const wantsMagicLink = authOpts.magicLink !== undefined;
    const wantsOidc = authOpts.oidc !== undefined;
    const wantsMfa = authOpts.mfa !== undefined;
    const wantsPasskey = authOpts.passkey !== undefined;
    const wantsApiKey = resolved.enableApiKeyProvider === true;
    const wantsPasswordBreach = resolved.passwordBreach?.enabled === true;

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
      ...providerIf(
        Boolean(wantsApiKey) && resolved.useTypeormStores,
        TypeormApiKeyProvider,
      ),
    ];

    const controllers = resolved.enableControllers
      ? [
          AuthController,
          ...controllerIf(Boolean(wantsSession), SessionsController),
          ...controllerIf(Boolean(authOpts.accessToken), TokensController),
          ...controllerIf(wantsPasswordReset, PasswordResetController),
          ...controllerIf(wantsEmailVerification, EmailVerificationController),
          ...controllerIf(wantsMfa, MfaController),
          ...controllerIf(wantsMagicLink, MagicLinkController),
          ...controllerIf(wantsOidc, OidcController),
          ...controllerIf(wantsPasskey, PasskeyController),
          ...controllerIf(
            wantsApiKey && resolved.useTypeormStores,
            ApiKeyController,
          ),
        ]
      : [];

    const imports: any[] = [
      AuthenticationModule.forRoot(authOpts),
      ...(resolved.authorization?.enabled === false
        ? []
        : [AuthorizationModule.forRoot(resolved.authorization)]),
      ...(resolved.useTypeormStores
        ? [TypeOrmModule.forFeature([...AUTH_TYPEORM_ENTITIES])]
        : []),
      ...(wantsPasswordBreach && resolved.passwordBreach
        ? [
            HttpClientModule.register({
              name: XNEST_PASSWORD_BREACH_HTTP_CLIENT,
              baseUrl: resolved.passwordBreach.baseUrl,
              timeout: resolved.passwordBreach.timeout,
            }),
          ]
        : []),
    ];

    return {
      module: XNestAuthModule,
      imports,
      controllers,
      providers: [
        { provide: XNEST_AUTH_OPTIONS, useValue: resolved },
        UsersService,
        CredentialsService,
        ...storeProviders,
        ...handlerProviders,
        ...authProviderProviders,
        ...providerIf(wantsPasswordBreach, PasswordBreachService),
      ],
      exports: [
        XNEST_AUTH_OPTIONS,
        UsersService,
        CredentialsService,
        AuthenticationModule,
        AuthorizationModule,
        ...(wantsApiKey && resolved.useTypeormStores
          ? [TypeormApiKeyProvider]
          : []),
        ...(wantsPasswordBreach ? [PasswordBreachService] : []),
      ],
    };
  }
}
