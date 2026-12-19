# Queue

Zod-validated BullMQ root-connection config for Nest's `BullModule`. Validates env and builds the shared connection. Per-queue names/processors stay in your app.

## With xnest-kit

```ts
import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { queueConfig } from 'xnest-kit/queue';

@Module({
  // reads + validates QUEUE_* env (Zod); invalid values throw (fail-fast)
  imports: [BullModule.forRootAsync(queueConfig.asProvider())],
})
export class AppModule {}
```

```env
QUEUE_REDIS_HOST=redis
QUEUE_REDIS_PORT=6379
QUEUE_REDIS_PASSWORD=secret
QUEUE_PREFIX=my-app
# QUEUE_REDIS_PORT=abc -> ZodError (invalid integer)
```

## Without xnest-kit (native NestJS)

```ts
import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { z } from 'zod';

// manual env parsing + validation (you maintain this)
const env = z
  .object({
    QUEUE_REDIS_HOST: z.string().default('localhost'),
    QUEUE_REDIS_PORT: z.coerce.number().int().min(0).max(65535).default(6379),
    QUEUE_REDIS_USERNAME: z.string().min(1).optional(),
    QUEUE_REDIS_PASSWORD: z.string().min(1).optional(),
    QUEUE_REDIS_DB: z.coerce.number().int().min(0).optional(),
    QUEUE_PREFIX: z.string().min(1).optional(),
    QUEUE_MANUAL_REGISTRATION: z
      .enum(['true', 'false', '1', '0'])
      .default('false'),
  })
  .parse(process.env);

@Module({
  imports: [
    BullModule.forRootAsync({
      useFactory: () => ({
        connection: {
          host: env.QUEUE_REDIS_HOST,
          port: env.QUEUE_REDIS_PORT,
          username: env.QUEUE_REDIS_USERNAME,
          password: env.QUEUE_REDIS_PASSWORD,
          db: env.QUEUE_REDIS_DB,
        },
        prefix: env.QUEUE_PREFIX,
        extraOptions: {
          manualRegistration:
            env.QUEUE_MANUAL_REGISTRATION === 'true' ||
            env.QUEUE_MANUAL_REGISTRATION === '1',
        },
      }),
    }),
  ],
})
export class AppModule {}
```

You also need to maintain the env schema/coercion/defaults and keep the connection shape consistent.

## Usage patterns

```ts
BullModule.forRootAsync(queueConfig.asProvider()); // default
BullModule.forRootAsync(queueConfig().asProvider()); // new namespace
BullModule.forRootAsync(queueConfig({ prefix: 'orders' }).asProvider()); // override (wins over env)
```

## Environment variables

| Variable                    | Maps to                           | Default     |
| --------------------------- | --------------------------------- | ----------- |
| `QUEUE_REDIS_HOST`          | `connection.host`                 | `localhost` |
| `QUEUE_REDIS_PORT`          | `connection.port`                 | `6379`      |
| `QUEUE_REDIS_USERNAME`      | `connection.username`             | unset       |
| `QUEUE_REDIS_PASSWORD`      | `connection.password`             | unset       |
| `QUEUE_REDIS_DB`            | `connection.db`                   | unset       |
| `QUEUE_PREFIX`              | `prefix`                          | unset       |
| `QUEUE_MANUAL_REGISTRATION` | `extraOptions.manualRegistration` | `false`     |

A caller override of `connection` replaces the whole env-derived connection object. Invalid values throw when resolved.
