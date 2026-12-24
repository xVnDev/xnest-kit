# Auth

Configurable NestJS auth toolkit for `xnest-kit`, built on top of:

- [`@nestjs/authentication`](https://docs.nestjs.com/security/authentication.md) (sessions, JWT bearer, API keys, password reset, email verification, magic link, OIDC, MFA, passkeys, handoff)
- [`@nestjs/authorization`](https://docs.nestjs.com/security/authorization.md) (policies/`@Can`)

## What it provides

- `XNestAuthModule.forRoot(...)`: composes `AuthenticationModule.forRoot(...)` + `AuthorizationModule.forRoot(...)` with pass-through options.
- TypeORM entities + store adapters for every Nest authentication storage contract (`AuthenticationStorage.registerSource(...)`).
- Default credential providers, registered in this order:
  - `SessionCookieAuthProvider` (`SessionCookieProvider`)
  - `JwtBearerAuthProvider` (`JwtBearerProvider`)
  - `TypeormApiKeyProvider` (`ApiKeyProvider`, optional)
- Default handlers and services: `CredentialsService`, `UsersService`, `PasswordBreachService`, `EmailVerificationHandlerImpl`, `PasswordResetHandlerImpl`, `MagicLinkHandlerImpl`, `OidcAccountResolverImpl`.
- Optional built-in controllers named after the [NestJS authentication docs](https://docs.nestjs.com/security/authentication.md): `AuthController`, `SessionsController`, `TokensController`, `EmailVerificationController`, `PasswordResetController`, `MfaController`, `MagicLinkController`, `OidcController`, `PasskeyController`, `ApiKeyController`.

## Quick start

```ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AUTH_TYPEORM_ENTITIES, XNestAuthModule } from 'xnest-kit/auth';

@Module({
  imports: [
    TypeOrmModule.forRoot({ /* ... */, entities: [...AUTH_TYPEORM_ENTITIES] }),
    XNestAuthModule.forRoot({
      authentication: {
        session: { absoluteTtl: '14d', idleTtl: '3d' },
        accessToken: { key: process.env.JWT_SECRET!, issuer: 'api', audience: 'app', ttl: '15m' },
        refreshToken: { ttl: '30d', absoluteTtl: '90d' },
        emailVerification: { url: 'https://app.example.com/verify-email' },
        passwordReset: { url: 'https://app.example.com/reset-password' },
        magicLink: { url: 'https://app.example.com/auth/magic', code: true },
        // oidc/mfa/passkey/handoff also pass through directly
      },
      enableApiKeyProvider: true,
      apiKey: { prefix: 'xnk' },
    }),
  ],
})
export class AppModule {}
```

## Built-in routes

Routes are mounted under `routePrefix` (default `auth`) and follow the docs:

| Controller                    | Routes (under `auth` by default)                                                                                                                                                  |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AuthController`              | `POST sign-up`, `POST sign-in`                                                                                                                                                    |
| `SessionsController`          | `GET sessions`, `DELETE sessions/:id`, `POST sign-out`, `POST sign-out-everywhere`                                                                                                |
| `TokensController`            | `POST token`, `POST token/refresh`, `POST token/revoke`                                                                                                                           |
| `EmailVerificationController` | `POST email/verification`, `POST email/verify`                                                                                                                                    |
| `PasswordResetController`     | `POST password/forgot`, `POST password/reset`                                                                                                                                     |
| `MfaController`               | `POST mfa/enroll`, `POST mfa/replace`, `POST mfa/confirm`, `POST mfa/verify`                                                                                                      |
| `MagicLinkController`         | `POST magic-link`, `POST magic-link/consume`, `POST magic-link/code`, `POST magic-link/hand-off`                                                                                  |
| `OidcController`              | `GET oidc/:provider/login`, `GET oidc/:provider/callback`                                                                                                                         |
| `PasskeyController`           | `POST passkeys/registration/options`, `POST passkeys/registration`, `GET passkeys`, `DELETE passkeys/:id`, `POST passkeys/authentication/options`, `POST passkeys/authentication` |
| `ApiKeyController`            | `POST api-keys`, `GET api-keys`, `DELETE api-keys/:id`                                                                                                                            |

Controllers are feature-gated: a route only appears when its corresponding `AuthenticationModule` option is configured. Set `enableControllers: false` to register none of them.

## Breached-password check

When `passwordBreach.enabled` is `true`, `CredentialsService.register()` checks new
passwords against the [Pwned Passwords](https://haveibeenpwned.com/API/v3#PwnedPasswords)
k-anonymity API before hashing them: only the first 5 characters of the SHA-1 hash
leave the server, and prefix range responses are cached with `CACHE_MANAGER`.

Install `@nestjs/http-client`, `@nestjs/cache-manager`, and `cache-manager`, and
register `CacheModule` (globally or in the module importing `XNestAuthModule`):

```ts
import { CacheModule } from '@nestjs/cache-manager';
import { XNestAuthModule } from 'xnest-kit/auth';

@Module({
  imports: [
    CacheModule.register({ isGlobal: true, ttl: 300_000 }),
    XNestAuthModule.forRoot({
      passwordBreach: {
        enabled: true,
        // baseUrl: 'https://api.pwnedpasswords.com',
        // timeout: '5s',
        // cacheTtl: 300_000,
        // minBreachCount: 1,
        // failOpen: true,
      },
    }),
  ],
})
export class AppModule {}
```

The same settings can be provided via `AUTH_PASSWORD_BREACH_ENABLED`,
`AUTH_PASSWORD_BREACH_BASE_URL`, `AUTH_PASSWORD_BREACH_TIMEOUT`,
`AUTH_PASSWORD_BREACH_CACHE_TTL`, `AUTH_PASSWORD_BREACH_MIN_BREACH_COUNT`,
and `AUTH_PASSWORD_BREACH_FAIL_OPEN`. `PasswordBreachService` is exported for
other flows (for example, validating a new password during password reset) and
offers `check(password)` and `assertNotBreached(password)`. By default an
unavailable upstream does not block sign-up (`failOpen: true`); set `failOpen: false`
to fail closed with a `502`/`504` instead.

## Notes

- All `@nestjs/authentication` module options are passed through via `authentication`.
- OIDC provider presets from Nest are re-exported (`google`, `github`, `microsoft`).
- Default handlers are baseline implementations; override them for production account-linking/email policies.
- Magic-link `request()` always answers `202`, whether or not the address exists; the account is created when the link is used.
- Password reset `forgot()` answers `202` without awaiting the lookup, so known and unknown addresses are indistinguishable by timing.
