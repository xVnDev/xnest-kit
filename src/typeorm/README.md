# TypeORM

Zod-validated TypeORM config for Nest's `TypeOrmModule`. Reads env, validates it (fail-fast), maps `DATABASE_URLS` to native replication, and exposes a `registerAs` namespace.

## With xnest-kit

```ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { typeormConfig } from 'xnest-kit/typeorm';

@Module({
  // env is read + validated (Zod) automatically; invalid values throw (fail-fast)
  imports: [TypeOrmModule.forRootAsync(typeormConfig.asProvider())],
})
export class AppModule {}
```

```env
DATABASE_URLS=postgres://user:pass@primary:5432/app,postgres://user:pass@replica:5432/app
DATABASE_AUTO_LOAD_ENTITIES=true
# DATABASE_RETRY_ATTEMPTS=abc  -> ZodError (invalid integer)
```

## Without xnest-kit (native NestJS)

```ts
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { z } from 'zod';

// manual env parsing + validation (you maintain this)
const envSchema = z.object({
  DATABASE_TYPE: z.string().default('postgres'),
  DATABASE_URL: z.string().min(1).optional(),
  DATABASE_URLS: z.string().optional(), // then split/trim/filter yourself
  DATABASE_SYNCHRONIZE: z.enum(['true', 'false', '1', '0']).default('false'),
  DATABASE_LOGGING: z.enum(['true', 'false', '1', '0']).default('false'),
  DATABASE_AUTO_LOAD_ENTITIES: z
    .enum(['true', 'false', '1', '0'])
    .default('false'),
  DATABASE_RETRY_ATTEMPTS: z.coerce.number().int().min(0).default(10),
  DATABASE_RETRY_DELAY: z.coerce.number().int().min(0).default(3000),
  DATABASE_MANUAL_INITIALIZATION: z
    .enum(['true', 'false', '1', '0'])
    .default('false'),
  DATABASE_SSL: z.enum(['true', 'false', '1', '0']).default('false'),
});

@Module({
  imports: [
    ConfigModule.forRoot({ validate: (env) => envSchema.parse(env) }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const urls = config
          .get<string>('DATABASE_URLS')
          ?.split(',')
          .map((v) => v.trim())
          .filter(Boolean);
        const single = config.get<string>('DATABASE_URL');
        const replication =
          urls && urls.length > 1
            ? {
                master: { url: urls[0] },
                slaves: urls.slice(1).map((url) => ({ url })),
              }
            : undefined;

        return {
          type: (config.get('DATABASE_TYPE') as 'postgres') ?? 'postgres',
          ...(replication ? { replication } : { url: urls?.[0] ?? single }),
          synchronize: config.get('DATABASE_SYNCHRONIZE') === 'true',
          logging: config.get('DATABASE_LOGGING') === 'true',
          autoLoadEntities:
            config.get('DATABASE_AUTO_LOAD_ENTITIES') === 'true',
          retryAttempts: Number(config.get('DATABASE_RETRY_ATTEMPTS') ?? 10),
          retryDelay: Number(config.get('DATABASE_RETRY_DELAY') ?? 3000),
          manualInitialization:
            config.get('DATABASE_MANUAL_INITIALIZATION') === 'true',
          ssl: config.get('DATABASE_SSL') === 'true',
        };
      },
    }),
  ],
})
export class AppModule {}
```

You also need to maintain the schema, defaults, coercions, and replication mapping yourself.

## Usage patterns

```ts
TypeOrmModule.forRootAsync(typeormConfig.asProvider()); // default
TypeOrmModule.forRootAsync(typeormConfig().asProvider()); // new namespace
TypeOrmModule.forRootAsync(
  typeormConfig({ logging: true, poolSize: 20 }).asProvider(),
); // override (wins over env)
```

## Environment variables

| Variable                         | Maps to                                            | Default    |
| -------------------------------- | -------------------------------------------------- | ---------- |
| `DATABASE_TYPE`                  | `type`                                             | `postgres` |
| `DATABASE_URL`                   | `url` for a single connection                      | _(none)_   |
| `DATABASE_URLS`                  | `url` + `replication`; first URL is writer/primary | _(none)_   |
| `DATABASE_SYNCHRONIZE`           | `synchronize`                                      | `false`    |
| `DATABASE_LOGGING`               | `logging`                                          | `false`    |
| `DATABASE_AUTO_LOAD_ENTITIES`    | `autoLoadEntities`                                 | `false`    |
| `DATABASE_RETRY_ATTEMPTS`        | `retryAttempts`                                    | `10`       |
| `DATABASE_RETRY_DELAY`           | `retryDelay`                                       | `3000`     |
| `DATABASE_MANUAL_INITIALIZATION` | `manualInitialization`                             | `false`    |
| `DATABASE_SSL`                   | `ssl` (`true`/`1` or `false`/`0`)                  | `false`    |

`DATABASE_URLS` is comma-separated; blank entries are ignored. When it has more than one URL, the first becomes `replication.master` and the rest become `replication.slaves`. Booleans accept `true`/`1` and `false`/`0`; numbers must be non-negative integers.

## Notes

- Credentials come from application-supplied URLs; none are hardcoded.
- Uses TypeORM's native `replication.master` / `replication.slaves` shape.
- **Writes, migrations, and transactions must use primary.** Replica reads can be stale due to replication lag.
- `DATABASE_SSL` is boolean-only. For CA/cert/mTLS options, pass `ssl`/driver `extra` via overrides.
