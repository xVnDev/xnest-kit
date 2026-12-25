import type { StorageModuleAsyncOptions } from '@nestjs/storage';
import { LocalDisk, S3Disk } from '@nestjs/storage';
import { describe, expect, it } from 'vitest';

import { resolveConfig, storageConfig } from './index.js';

describe('storageConfig', () => {
  it('is a callable namespaced config factory', () => {
    expect(typeof storageConfig).toBe('function');
    expect(typeof resolveConfig).toBe('function');
    expect(storageConfig().KEY).toBe(storageConfig.KEY);

    const provider = storageConfig.asProvider();
    expect(provider).toMatchObject({
      inject: [storageConfig.KEY],
      useFactory: expect.any(Function),
    });
    const resolved = storageConfig()();
    expect(provider.useFactory(resolved)).toBe(resolved);

    const asyncOptions: StorageModuleAsyncOptions[] = [
      storageConfig.asProvider(),
      storageConfig().asProvider(),
      storageConfig({ default: 'files' }).asProvider(),
    ];
    expect(asyncOptions).toHaveLength(3);
  });

  it('resolves a local disk by default', () => {
    const resolved = resolveConfig({}, {})();

    expect(resolved.default).toBe('private');
    expect(resolved.disks?.private).toBeInstanceOf(LocalDisk);
    expect(resolved.disks?.private?.url('hello.txt')).toBe(
      'http://localhost:3000/files/hello.txt',
    );
  });

  it('supports local signed URLs', () => {
    const resolved = resolveConfig(
      {},
      {
        STORAGE_SIGNING_KEY: 'x'.repeat(32),
        STORAGE_SIGNED_URL_BASE_URL: 'https://api.example.com/files',
      },
    )();

    expect(resolved.disks?.private).toBeInstanceOf(LocalDisk);
  });

  it('supports local signed URLs with the default base URL', () => {
    const resolved = resolveConfig(
      {},
      { STORAGE_SIGNING_KEY: 'x'.repeat(32) },
    )();

    expect(resolved.disks?.private).toBeInstanceOf(LocalDisk);
  });

  it('resolves an S3 disk with credentials', () => {
    const resolved = resolveConfig(
      {},
      {
        STORAGE_DRIVER: 's3',
        STORAGE_DEFAULT_DISK: 'uploads',
        S3_ENDPOINT: 'http://localhost:9000',
        S3_REGION: 'us-east-1',
        S3_BUCKET: 'assets',
        S3_FORCE_PATH_STYLE: 'true',
        AWS_ACCESS_KEY_ID: 'key',
        AWS_SECRET_ACCESS_KEY: 'secret',
        AWS_SESSION_TOKEN: 'token',
      },
    )();

    expect(resolved.default).toBe('uploads');
    expect(resolved.disks?.uploads).toBeInstanceOf(S3Disk);
  });

  it('resolves an S3 disk without endpoint, session token or public URL', () => {
    const resolved = resolveConfig(
      {},
      {
        STORAGE_DRIVER: 's3',
        AWS_ACCESS_KEY_ID: 'key',
        AWS_SECRET_ACCESS_KEY: 'secret',
      },
    )();

    expect(resolved.disks?.private).toBeInstanceOf(S3Disk);
  });

  it('resolves an S3 disk with a public URL', () => {
    const resolved = resolveConfig(
      {},
      {
        STORAGE_DRIVER: 's3',
        STORAGE_PUBLIC_URL: 'https://cdn.example.com/assets',
        AWS_ACCESS_KEY_ID: 'key',
        AWS_SECRET_ACCESS_KEY: 'secret',
      },
    )();

    expect(resolved.disks?.private).toBeInstanceOf(S3Disk);
  });

  it('throws when S3 credentials are incomplete', () => {
    expect(() =>
      resolveConfig(
        {},
        { STORAGE_DRIVER: 's3', AWS_SECRET_ACCESS_KEY: 'secret' },
      )(),
    ).toThrow('S3Disk needs credentials');
  });

  it('applies caller overrides last', () => {
    const disk = new LocalDisk({ root: 'override' });
    expect(
      resolveConfig(
        { default: 'custom', disks: { custom: disk } },
        { STORAGE_DEFAULT_DISK: 'private' },
      )(),
    ).toMatchObject({ default: 'custom', disks: { custom: disk } });
  });

  it('throws on invalid env values', () => {
    expect(() =>
      resolveConfig({}, { STORAGE_SIGNING_KEY: 'too-short' })(),
    ).toThrow();
    expect(() =>
      resolveConfig({}, { S3_FORCE_PATH_STYLE: 'maybe' })(),
    ).toThrow();
  });
});
