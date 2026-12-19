---
'xnest-kit': patch
---

Simplify the TypeORM, cache, queue, i18n, mail, storage and Observe subpaths to callable zod-validated `registerAs` config namespaces that target Nest's first-party module options and expose `KEY` / `asProvider()` without wrapper modules. Env values are validated at resolution time, caller overrides win, and shared namespace helpers live in `src/common/config.ts`. The cache config can build Keyv Redis stores from `CACHE_REDIS_URL` / `CACHE_REDIS_URLS`: the first URL is the blocking primary store and the rest become non-blocking fallbacks, mirroring TypeORM's primary-first `DATABASE_URLS` convention. Document every subpath's status in the README feature table and refresh the compatibility matrix and roadmap to match the shipped APIs.
