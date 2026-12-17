---
'xnest-kit': major
---

Simplify the swagger subpath to a single `swaggerConfig` export. It can be used
directly as bootstrap options or called with overrides, and keeps optional
Scalar UI support through `ui: 'scalar'`. Passing the config enables docs, so
the `enabled` flag is removed. The UI mount path is now named `path` (instead of
`docsPath`), and the JSON document URL is derived from it as `/${path}-json`,
matching Nest's default. The setup and option resolver helpers are now internal. Scalar keeps its jsDelivr CDN default and accepts a CSP
`nonce`; the default security headers now allow that CDN and Scalar's inline
bootstrap script. Auth options cover bearer, API key and cookie schemes, with a
`__Host-sid` cookie default for `@nestjs/authentication` sessions.
