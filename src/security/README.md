# Security

Config resolver for Nest's built-in `useSecurityHeaders()`, `enableCors()`, and `enableCsrfProtection()`. No Helmet dependency.

## With xnest-kit

```ts
import { securityConfig } from 'xnest-kit/security';

const security = securityConfig({
  cors: { origin: 'https://app.example.com' },
  csrf: { exclude: ['/webhooks/github'] },
});

app.useSecurityHeaders(security.headers);
app.enableCors(security.cors);
if (security.csrf) app.enableCsrfProtection(security.csrf);
```

## Without xnest-kit (native NestJS)

```ts
const isProd = process.env.NODE_ENV === 'production';

app.useSecurityHeaders({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: [`'self'`],
      scriptSrc: [`'self'`, 'https://cdn.jsdelivr.net', `'unsafe-inline'`],
      // ...other directives you must keep in sync
    },
  },
  strictTransportSecurity: isProd
    ? { maxAge: 31536000, includeSubDomains: true }
    : false,
  referrerPolicy: { policy: 'no-referrer' },
  frameguard: { action: 'deny' },
});

app.enableCors({ origin: 'https://app.example.com' });

app.enableCsrfProtection({
  cookie: { httpOnly: true, sameSite: 'strict', secure: isProd },
  exclude: ['/webhooks/github'],
});
```

You also need to maintain safe defaults (HSTS in prod only, CSP compatible with Scalar, secure cookie defaults) across apps.

## Behavior

- Security headers and CORS are enabled by default (CORS defaults to `{}`). CSRF is opt-in with `csrf: {}`.
- Skip a hook call to disable that setting.
- `headers` always resolves to `SecurityHeadersOptions`; `cors` resolves to CORS options.
- A boolean CORS value is rejected; pass an options object or delegate.
- Nest CSRF is browser-metadata based (`Sec-Fetch-Site` / `Origin` fallback); non-browser clients or proxies rewriting `Host` may need `trustedOrigins` or exclusions.
