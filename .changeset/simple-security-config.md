---
'xnest-kit': major
---

Replace the `securityHeaders`, `csrf` and `cors` bootstrap options and their public setup helpers with a single callable `securityConfig`, mirroring `swaggerConfig`. Security headers, CORS and CSRF now call Nest's built-in `app.useSecurityHeaders()`, `app.enableCors()` and `app.enableCsrfProtection()` hooks directly, and the `helmet` dependency is removed. Pass `security: securityConfig({ csrf: {} })` to enable CSRF or `security: false` to skip all three. `SecurityOptions` is the only security type: `headers` always holds `SecurityHeadersOptions` and `cors` always holds CORS options (default `{}`, using Nest's defaults), while `csrf` is optional and off by default. A boolean CORS value is rejected. The default CSP still allows Scalar's jsDelivr bundle and inline bootstrap script.
