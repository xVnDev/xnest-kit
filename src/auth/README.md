# Auth

Configurable NestJS auth toolkit for `xnest-kit`, built on top of:

- `@nestjs/authentication` (sessions, JWT bearer, API keys, password reset, email verification, magic link, OIDC, MFA, passkeys, handoff)
- `@nestjs/authorization` (policies/`@Can`)

## What it provides

- `XNestAuthModule.forRoot(...)`: composes `AuthenticationModule.forRoot(...)` + `AuthorizationModule.forRoot(...)` with pass-through options.
- TypeORM entities + store adapters for Nest authentication contracts (`AuthenticationStorage.registerSource(...)`).
- Default credential providers:
  - `SessionAuthProvider` (`SessionCookieProvider`)
  - `JwtAuthProvider` (`JwtBearerProvider`)
  - `ApiKeyAuthProvider` (`ApiKeyProvider`, optional)
- Default handlers/services for common flows (password, email verification, password reset, magic link, OIDC resolver).
- Optional built-in controllers for common endpoints.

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

## Notes

- All `@nestjs/authentication` module options are passed through via `authentication`.
- OIDC provider presets from Nest are re-exported (`google`, `github`, `microsoft`).
- Default handlers are baseline implementations; override them for production account-linking/email policies.
