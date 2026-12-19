import type { StorageDisk, StorageModuleOptions } from '@nestjs/storage';
import { LocalDisk, S3Disk } from '@nestjs/storage';
import { z } from 'zod';

import {
  createConfigNamespace,
  withDefaultNamespace,
  type ConfigNamespace,
} from '../common/config.js';
import { zodBooleanEnv } from '../common/env.js';

/** Environment shape accepted by the storage config resolver. */
export type StorageEnv = NodeJS.ProcessEnv;

const envSchema = z.object({
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  STORAGE_DEFAULT_DISK: z.string().min(1).default('private'),
  STORAGE_ROOT: z.string().min(1).default('storage'),
  STORAGE_SIGNING_KEY: z.string().min(32).optional(),
  STORAGE_PUBLIC_URL: z.string().min(1).optional(),
  STORAGE_SIGNED_URL_BASE_URL: z.string().min(1).optional(),
  APP_URL: z.string().min(1).default('http://localhost:3000'),
  S3_ENDPOINT: z.string().min(1).optional(),
  S3_REGION: z.string().min(1).default('us-east-1'),
  S3_BUCKET: z.string().min(1).default('xnest-kit'),
  S3_FORCE_PATH_STYLE: zodBooleanEnv.default(false),
  AWS_ACCESS_KEY_ID: z.string().min(1).optional(),
  AWS_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  AWS_SESSION_TOKEN: z.string().min(1).optional(),
});

type ParsedStorageEnv = z.infer<typeof envSchema>;

/** Creates the single disk described by the storage environment. */
function resolveDisk(parsed: ParsedStorageEnv): StorageDisk {
  const publicUrl =
    parsed.STORAGE_PUBLIC_URL ??
    (parsed.STORAGE_DRIVER === 'local' ? `${parsed.APP_URL}/files` : undefined);
  const signedUrls =
    parsed.STORAGE_SIGNING_KEY === undefined
      ? {}
      : {
          signedUrls: {
            baseUrl:
              parsed.STORAGE_SIGNED_URL_BASE_URL ?? `${parsed.APP_URL}/signed`,
            keys: [parsed.STORAGE_SIGNING_KEY],
          },
        };

  if (parsed.STORAGE_DRIVER === 'local') {
    return new LocalDisk({
      root: `${parsed.STORAGE_ROOT}/${parsed.STORAGE_DEFAULT_DISK}`,
      ...(publicUrl === undefined ? {} : { publicUrl }),
      ...signedUrls,
    });
  }

  const credentials =
    parsed.AWS_ACCESS_KEY_ID === undefined ||
    parsed.AWS_SECRET_ACCESS_KEY === undefined
      ? {}
      : {
          credentials: {
            accessKeyId: parsed.AWS_ACCESS_KEY_ID,
            secretAccessKey: parsed.AWS_SECRET_ACCESS_KEY,
            ...(parsed.AWS_SESSION_TOKEN === undefined
              ? {}
              : { sessionToken: parsed.AWS_SESSION_TOKEN }),
          },
        };

  return new S3Disk({
    bucket: parsed.S3_BUCKET,
    region: parsed.S3_REGION,
    forcePathStyle: parsed.S3_FORCE_PATH_STYLE,
    ...(parsed.S3_ENDPOINT === undefined
      ? {}
      : { endpoint: parsed.S3_ENDPOINT }),
    ...(publicUrl === undefined ? {} : { publicUrl }),
    ...credentials,
  });
}

/**
 * Resolves {@link StorageModuleOptions} from env defaults and overrides.
 *
 * A single disk named by `STORAGE_DEFAULT_DISK` is created from the env; pass
 * extra disks through `options` when an application needs several buckets or
 * roots. A local disk is suitable for development, not multi-instance
 * production storage. Caller options are applied last.
 */
function resolveDefaults(
  options: Partial<StorageModuleOptions>,
  env: StorageEnv,
): StorageModuleOptions {
  const parsed = envSchema.parse(env);
  const diskName = parsed.STORAGE_DEFAULT_DISK;

  return {
    default: diskName,
    disks: { [diskName]: resolveDisk(parsed) },
    ...options,
  };
}

/** Creates a namespaced storage config from env defaults and overrides. */
export const resolveConfig = (
  options: Partial<StorageModuleOptions> = {},
  env: StorageEnv = process.env,
): ConfigNamespace<StorageModuleOptions> =>
  createConfigNamespace('storage', () => resolveDefaults(options, env));

/** Callable config that also exposes the default namespace's `KEY`/`asProvider()`. */
export type StorageConfig = typeof resolveConfig &
  ConfigNamespace<StorageModuleOptions>;

const defaultNamespace = resolveConfig();

/**
 * Storage configuration for `xnest-kit/storage`.
 *
 * @example
 * ```ts
 * StorageModule.forRootAsync(storageConfig.asProvider());
 * ```
 */
export const storageConfig: StorageConfig = withDefaultNamespace(
  resolveConfig,
  defaultNamespace,
);
