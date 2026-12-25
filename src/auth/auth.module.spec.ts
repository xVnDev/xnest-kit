import type { DynamicModule, Provider, Type } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { HttpClientModule, getHttpClientToken } from '@nestjs/http-client';
import { TypeOrmModule } from '@nestjs/typeorm';
import { describe, expect, it } from 'vitest';

import {
  XNEST_AUTH_OPTIONS,
  XNEST_PASSWORD_BREACH_HTTP_CLIENT,
} from './auth.constants.js';
import { XNestAuthModule } from './auth.module.js';
import { ApiKeyController } from './controllers/api-key.controller.js';
import { AuthController } from './controllers/auth.controller.js';
import { EmailVerificationController } from './controllers/email-verification.controller.js';
import { MagicLinkController } from './controllers/magic-link.controller.js';
import { MfaController } from './controllers/mfa.controller.js';
import { OidcController } from './controllers/oidc.controller.js';
import { PasskeyController } from './controllers/passkey.controller.js';
import { PasswordResetController } from './controllers/password-reset.controller.js';
import { SessionsController } from './controllers/sessions.controller.js';
import { TokensController } from './controllers/tokens.controller.js';
import { AUTH_TYPEORM_ENTITIES } from './entities/index.js';
import { JwtBearerAuthProvider } from './providers/jwt-bearer.provider.js';
import { SessionCookieAuthProvider } from './providers/session-cookie.provider.js';
import { TypeormApiKeyProvider } from './providers/api-key.provider.js';
import { CredentialsService } from './services/credentials.service.js';
import { EmailVerificationHandlerImpl } from './services/email-verification.handler.js';
import { MagicLinkHandlerImpl } from './services/magic-link.handler.js';
import { OidcAccountResolverImpl } from './services/oidc-account.resolver.js';
import { PasswordBreachService } from './services/password-breach.service.js';
import { PasswordResetHandlerImpl } from './services/password-reset.handler.js';
import { UsersService } from './services/users.service.js';
import { AUTH_TYPEORM_STORES } from './stores/index.js';

const jwtKey = '0123456789abcdef0123456789abcdef';

function importedModules(dynamic: DynamicModule): unknown[] {
  const imports = dynamic.imports ?? [];
  return imports.map((entry) =>
    typeof entry === 'function'
      ? entry
      : (entry as { module?: unknown }).module,
  );
}

function importedDynamic(
  dynamic: DynamicModule,
  moduleClass: Type<unknown>,
): DynamicModule | undefined {
  const imports = dynamic.imports ?? [];
  return imports.find(
    (entry): entry is DynamicModule =>
      typeof entry === 'object' &&
      entry !== null &&
      'module' in entry &&
      entry.module === moduleClass,
  );
}

function providerToken(provider: Provider): unknown {
  return typeof provider === 'function' ? provider : provider.provide;
}

describe('XNestAuthModule wiring', () => {
  it('uses default options when forRoot is called without arguments', () => {
    const dynamic = XNestAuthModule.forRoot();

    expect(dynamic.module).toBe(XNestAuthModule);
    expect(importedModules(dynamic)).toEqual([
      AuthenticationModule,
      AuthorizationModule,
      TypeOrmModule,
    ]);
    expect(dynamic.controllers).toEqual([AuthController]);
    expect(dynamic.exports).toContain(XNEST_AUTH_OPTIONS);
    expect(dynamic.exports).toContain(UsersService);
    expect(dynamic.exports).toContain(CredentialsService);
    expect(dynamic.exports).toContain(AuthenticationModule);
    expect(dynamic.exports).toContain(AuthorizationModule);
    expect(dynamic.exports).not.toContain(TypeormApiKeyProvider);
    expect(dynamic.exports).not.toContain(PasswordBreachService);

    const providers = dynamic.providers ?? [];
    const authOptions = providers.find(
      (provider) => providerToken(provider) === XNEST_AUTH_OPTIONS,
    ) as { useValue?: unknown } | undefined;
    expect(authOptions?.useValue).toMatchObject({
      authentication: {},
      authorization: { enabled: true },
      useTypeormStores: true,
      routePrefix: 'auth',
      enableControllers: true,
      enableApiKeyProvider: false,
    });
    expect(providers).toContain(UsersService);
    expect(providers).toContain(CredentialsService);
    for (const Store of AUTH_TYPEORM_STORES) {
      expect(providers).toContain(Store);
    }
    expect(providers).not.toContain(SessionCookieAuthProvider);
    expect(providers).not.toContain(JwtBearerAuthProvider);
    expect(providers).not.toContain(TypeormApiKeyProvider);
    expect(providers).not.toContain(EmailVerificationHandlerImpl);
    expect(providers).not.toContain(PasswordResetHandlerImpl);
    expect(providers).not.toContain(MagicLinkHandlerImpl);
    expect(providers).not.toContain(OidcAccountResolverImpl);
    expect(providers).not.toContain(PasswordBreachService);
  });

  it('registers every feature provider, controller, handler and store when enabled', () => {
    const dynamic = XNestAuthModule.forRoot({
      authentication: {
        session: {},
        accessToken: { key: jwtKey },
        emailVerification: { url: 'https://app.example.com/verify' },
        passwordReset: { url: 'https://app.example.com/reset' },
        magicLink: { url: 'https://app.example.com/magic' },
        oidc: {
          callbackUrl: 'https://app.example.com/oidc/callback',
          providers: {},
        },
        mfa: { encryption: false },
        passkey: {
          rpId: 'example.com',
          rpName: 'Example',
          origins: ['https://app.example.com'],
        },
      },
      enableApiKeyProvider: true,
      passwordBreach: {
        enabled: true,
        baseUrl: 'https://passwords.example.com',
        timeout: 2000,
      },
    });

    expect(importedModules(dynamic)).toEqual([
      AuthenticationModule,
      AuthorizationModule,
      TypeOrmModule,
      HttpClientModule,
    ]);
    const typeormImport = importedDynamic(dynamic, TypeOrmModule);
    expect(typeormImport?.providers).toHaveLength(AUTH_TYPEORM_ENTITIES.length);

    expect(dynamic.controllers).toEqual([
      AuthController,
      SessionsController,
      TokensController,
      PasswordResetController,
      EmailVerificationController,
      MfaController,
      MagicLinkController,
      OidcController,
      PasskeyController,
      ApiKeyController,
    ]);

    const providers = dynamic.providers ?? [];
    expect(providers).toContain(UsersService);
    expect(providers).toContain(CredentialsService);
    for (const Store of AUTH_TYPEORM_STORES) {
      expect(providers).toContain(Store);
    }
    expect(providers).toContain(EmailVerificationHandlerImpl);
    expect(providers).toContain(PasswordResetHandlerImpl);
    expect(providers).toContain(MagicLinkHandlerImpl);
    expect(providers).toContain(OidcAccountResolverImpl);
    expect(providers).toContain(SessionCookieAuthProvider);
    expect(providers).toContain(JwtBearerAuthProvider);
    expect(providers).toContain(TypeormApiKeyProvider);
    expect(providers).toContain(PasswordBreachService);

    expect(dynamic.exports).toContain(XNEST_AUTH_OPTIONS);
    expect(dynamic.exports).toContain(UsersService);
    expect(dynamic.exports).toContain(CredentialsService);
    expect(dynamic.exports).toContain(AuthenticationModule);
    expect(dynamic.exports).toContain(AuthorizationModule);
    expect(dynamic.exports).toContain(TypeormApiKeyProvider);
    expect(dynamic.exports).toContain(PasswordBreachService);
  });

  it('registers the named HTTP client, service, and export when password breach is enabled', () => {
    const dynamic = XNestAuthModule.forRoot({
      useTypeormStores: false,
      authentication: {},
      passwordBreach: {
        enabled: true,
        baseUrl: 'https://passwords.example.com',
      },
    });

    expect(dynamic.providers).toContain(PasswordBreachService);
    expect(dynamic.exports).toContain(PasswordBreachService);
    expect(getHttpClientToken(XNEST_PASSWORD_BREACH_HTTP_CLIENT)).toBe(
      'HttpClient:xnest_auth_password_breach',
    );

    expect(importedModules(dynamic)).toContain(HttpClientModule);
  });

  it('omits stores, controllers and API key wiring when disabled', () => {
    const dynamic = XNestAuthModule.forRoot({
      useTypeormStores: false,
      enableApiKeyProvider: true,
      enableControllers: false,
      authentication: {
        session: {},
        accessToken: { key: jwtKey },
      },
      authorization: { enabled: false },
      passwordBreach: { enabled: false },
    });

    expect(importedModules(dynamic)).toEqual([AuthenticationModule]);
    expect(dynamic.controllers).toEqual([]);

    const providers = dynamic.providers ?? [];
    for (const Store of AUTH_TYPEORM_STORES) {
      expect(providers).not.toContain(Store);
    }
    expect(providers).not.toContain(TypeormApiKeyProvider);
    expect(providers).toContain(SessionCookieAuthProvider);
    expect(providers).toContain(JwtBearerAuthProvider);
    expect(providers).not.toContain(PasswordBreachService);
    expect(dynamic.exports).not.toContain(TypeormApiKeyProvider);
    expect(dynamic.exports).not.toContain(PasswordBreachService);
    expect(dynamic.exports).toContain(AuthorizationModule);
  });

  it('honors explicit provider flags over authentication options', () => {
    const withoutConfig = XNestAuthModule.forRoot({
      useTypeormStores: false,
      enableControllers: false,
      enableSessionProvider: true,
      enableJwtProvider: true,
    });
    expect(withoutConfig.providers).toContain(SessionCookieAuthProvider);
    expect(withoutConfig.providers).toContain(JwtBearerAuthProvider);
    expect(withoutConfig.controllers).toEqual([]);

    const disabled = XNestAuthModule.forRoot({
      useTypeormStores: false,
      enableSessionProvider: false,
      enableJwtProvider: false,
      authentication: {
        session: {},
        accessToken: { key: jwtKey },
      },
    });
    expect(disabled.providers).not.toContain(SessionCookieAuthProvider);
    expect(disabled.providers).not.toContain(JwtBearerAuthProvider);
    expect(disabled.controllers).toEqual([AuthController, TokensController]);
  });

  it('omits the HTTP client and service when password breach is disabled', () => {
    const dynamic = XNestAuthModule.forRoot({
      useTypeormStores: false,
      authentication: {},
    });

    expect(dynamic.providers).not.toContain(PasswordBreachService);
    expect(dynamic.exports).not.toContain(PasswordBreachService);
    expect(importedModules(dynamic)).not.toContain(HttpClientModule);
  });
});
