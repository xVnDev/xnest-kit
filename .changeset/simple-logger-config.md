---
'xnest-kit': minor
---

Simplify the logger subpath to a single `loggerConfig` export. It can be used
directly as `ConsoleLoggerOptions` or called with overrides and an env record.
JSON output defaults to enabled only in production, and common secret fields
are redacted by default. The pino-based module, service, middleware and request
context helpers are removed.
