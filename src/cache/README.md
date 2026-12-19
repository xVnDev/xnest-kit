# Cache

Zod-validated cache config for Nest's `CacheModule` (cache-manager/Keyv). Validates env, parses Redis URLs, builds primary/fallback stores, and adds safe error listeners.

## With xnest-kit

```ts
import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import { cacheConfig } from 'xnest-kit/cache';

@Module({
  // reads + validates CACHE_* env (Zod); invalid values throw (fail-fast)
  imports: [CacheModule.registerAsync(cacheConfig.asProvider())],
})
export class AppModule {}
```

```env
CACHE_REDIS_URLS=redis://primary:6379,redis://replica:6379
CACHE_TTL=5000
# CACHE_TTL=abc -> ZodError (invalid integer)
```

## Without xnest-kit (native NestJS)

```ts
import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import Keyv from 'keyv';
import { createKeyv, createKeyvNonBlocking } from '@keyv/redis';
import { z } from 'zod';

// manual env parsing + validation (you maintain this)
const env = z
  .object({
    CACHE_TTL: z.coerce.number().int().min(0).optional(),
    CACHE_REFRESH_THRESHOLD: z.coerce.number().int().min(0).optional(),
    CACHE_NON_BLOCKING: z.enum(['true', 'false', '1', '0']).default('false'),
    CACHE_REDIS_URL: z.string().min(1).optional(),
    CACHE_REDIS_URLS: z.string().optional(),
  })
  .parse(process.env);

const urls = (env.CACHE_REDIS_URLS ?? env.CACHE_REDIS_URL ?? '')
  .split(',')
  .map((v) => v.trim())
  .filter(Boolean);

const stores = urls.length
  ? [
      createKeyv(urls[0]),
      ...urls.slice(1).map((url) => createKeyvNonBlocking(url)),
    ]
  : undefined;

// prevent unhandled 'error' events from crashing the process
for (const store of stores ?? []) (store as Keyv).on?.('error', () => {});

@Module({
  imports: [
    CacheModule.registerAsync({
      useFactory: () => ({
        ttl: env.CACHE_TTL,
        refreshThreshold: env.CACHE_REFRESH_THRESHOLD,
        nonBlocking:
          env.CACHE_NON_BLOCKING === 'true' || env.CACHE_NON_BLOCKING === '1',
        ...(stores ? { stores } : {}),
      }),
    }),
  ],
})
export class AppModule {}
```

You also need to maintain env schema/coercion/defaults, handle namespace/connection timeout, and keep store ordering consistent.

## Usage patterns

```ts
CacheModule.registerAsync(cacheConfig.asProvider()); // default
CacheModule.registerAsync(cacheConfig().asProvider()); // new namespace
CacheModule.registerAsync(cacheConfig({ ttl: 5_000 }).asProvider()); // override (wins over env)
```

To supply application-owned stores, pass `stores` in overrides (replaces env-derived stores): `cacheConfig({ stores: [myStore] }).asProvider()`.

## Environment variables

| Variable                         | Maps to                         | Default |
| -------------------------------- | ------------------------------- | ------- |
| `CACHE_TTL`                      | `ttl` (ms)                      | unset   |
| `CACHE_REFRESH_THRESHOLD`        | `refreshThreshold`              | unset   |
| `CACHE_NAMESPACE`                | Keyv namespace and `namespace`  | unset   |
| `CACHE_NON_BLOCKING`             | `nonBlocking`                   | `false` |
| `CACHE_IS_GLOBAL`                | `isGlobal`                      | `false` |
| `CACHE_REDIS_URL`                | single Redis store              | unset   |
| `CACHE_REDIS_URLS`               | primary + fallback Redis stores | unset   |
| `CACHE_REDIS_CONNECTION_TIMEOUT` | Keyv Redis connect timeout (ms) | unset   |

## Notes

- Without a Redis URL the in-memory default is used.
- `CACHE_REDIS_URLS` takes precedence; first URL is the blocking primary, rest are non-blocking fallbacks.
- Install `@keyv/redis` when using Redis stores.
- Invalid env values are rejected when the namespace is resolved.
