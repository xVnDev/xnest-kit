# Storage

Zod-validated storage config for Nest's `StorageModule`. Validates env and builds one local or S3 disk from it.

## With xnest-kit

```ts
import { StorageModule } from '@nestjs/storage';
import { Module } from '@nestjs/common';
import { storageConfig } from 'xnest-kit/storage';

@Module({
  // reads + validates STORAGE_* / S3_* env (Zod); invalid values throw (fail-fast)
  imports: [StorageModule.forRootAsync(storageConfig.asProvider())],
})
export class AppModule {}
```

```env
STORAGE_DRIVER=s3
S3_BUCKET=my-bucket
S3_REGION=ap-southeast-1
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
# STORAGE_DRIVER=ftp -> ZodError (invalid enum)
```

## Without xnest-kit (native NestJS)

```ts
import { StorageModule, LocalDisk, S3Disk } from '@nestjs/storage';
import { Module } from '@nestjs/common';
import { z } from 'zod';

// manual env parsing + validation (you maintain this)
const env = z
  .object({
    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    STORAGE_DEFAULT_DISK: z.string().default('private'),
    STORAGE_ROOT: z.string().default('storage'),
    STORAGE_PUBLIC_URL: z.string().url().optional(),
    S3_ENDPOINT: z.string().optional(),
    S3_REGION: z.string().default('us-east-1'),
    S3_BUCKET: z.string().default('xnest-kit'),
    S3_FORCE_PATH_STYLE: z.enum(['true', 'false', '1', '0']).default('false'),
    AWS_ACCESS_KEY_ID: z.string().optional(),
    AWS_SECRET_ACCESS_KEY: z.string().optional(),
    AWS_SESSION_TOKEN: z.string().optional(),
  })
  .parse(process.env);

const disk =
  env.STORAGE_DRIVER === 's3'
    ? new S3Disk({
        bucket: env.S3_BUCKET,
        region: env.S3_REGION,
        endpoint: env.S3_ENDPOINT,
        forcePathStyle:
          env.S3_FORCE_PATH_STYLE === 'true' || env.S3_FORCE_PATH_STYLE === '1',
        credentials:
          env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY
            ? {
                accessKeyId: env.AWS_ACCESS_KEY_ID,
                secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
                sessionToken: env.AWS_SESSION_TOKEN,
              }
            : undefined,
      })
    : new LocalDisk({
        root: env.STORAGE_ROOT,
        publicUrl: env.STORAGE_PUBLIC_URL,
      });

@Module({
  imports: [
    StorageModule.forRoot({
      default: env.STORAGE_DEFAULT_DISK,
      disks: { [env.STORAGE_DEFAULT_DISK]: disk },
    }),
  ],
})
export class AppModule {}
```

You also need to maintain env schema/coercion/defaults, enforce driver-specific requirements, and apply defaults.

## Usage patterns

```ts
StorageModule.forRootAsync(storageConfig.asProvider()); // default
StorageModule.forRootAsync(storageConfig().asProvider()); // new namespace
StorageModule.forRootAsync(storageConfig({ default: 'uploads' }).asProvider()); // override (wins over env)
```

## Environment variables

| Variable                      | Maps to                          | Default                 |
| ----------------------------- | -------------------------------- | ----------------------- |
| `STORAGE_DRIVER`              | `local` or `s3`                  | `local`                 |
| `STORAGE_DEFAULT_DISK`        | disk name and `default`          | `private`               |
| `STORAGE_ROOT`                | local disk root                  | `storage`               |
| `STORAGE_SIGNING_KEY`         | signed-url key (minimum 32)      | unset                   |
| `STORAGE_PUBLIC_URL`          | disk `publicUrl`                 | unset                   |
| `STORAGE_SIGNED_URL_BASE_URL` | signed-url route                 | `${APP_URL}/signed`     |
| `APP_URL`                     | local public/signed URL fallback | `http://localhost:3000` |
| `S3_ENDPOINT`                 | `S3Disk` endpoint                | unset                   |
| `S3_REGION`                   | `S3Disk` region                  | `us-east-1`             |
| `S3_BUCKET`                   | `S3Disk` bucket                  | `xnest-kit`             |
| `S3_FORCE_PATH_STYLE`         | `S3Disk` `forcePathStyle`        | `false`                 |
| `AWS_ACCESS_KEY_ID`           | S3 credentials                   | SDK default             |
| `AWS_SECRET_ACCESS_KEY`       | S3 credentials                   | SDK default             |
| `AWS_SESSION_TOKEN`           | S3 credentials                   | SDK default             |

Local disk is for development, not multi-instance production storage.
