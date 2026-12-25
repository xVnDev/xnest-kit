# Rate limit

Config helper for Nest's built-in `ThrottlerModule`. No wrapper module.

## With xnest-kit

```ts
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { Module } from '@nestjs/common';
import { throttleConfig } from 'xnest-kit/rate-limit';

@Module({
  imports: [ThrottlerModule.forRoot(throttleConfig())],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
```

## Without xnest-kit (native NestJS)

```ts
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { Module } from '@nestjs/common';

@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 10 }],
      // keep defaults/env parsing consistent across apps
    }),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
```

## Overrides

```ts
ThrottlerModule.forRoot(
  throttleConfig({ throttlers: [{ ttl: 60_000, limit: 100 }] }),
);
```

## Notes

- Uses `@nestjs/throttler` directly (peer dependency).
- Apply `ThrottlerGuard` via `APP_GUARD` or per-route as needed.
