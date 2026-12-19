import type { SharedBullAsyncConfiguration } from '@nestjs/bullmq';
import { describe, expect, it } from 'vitest';

import { queueConfig, resolveConfig } from './index.js';

describe('queueConfig', () => {
  it('is a callable namespaced config factory', () => {
    expect(typeof queueConfig).toBe('function');
    expect(typeof resolveConfig).toBe('function');
    expect(queueConfig().KEY).toBe(queueConfig.KEY);

    const provider = queueConfig.asProvider();
    expect(provider).toMatchObject({
      inject: [queueConfig.KEY],
      useFactory: expect.any(Function),
    });
    expect(provider.useFactory(queueConfig()())).toEqual(queueConfig()());

    const asyncOptions: SharedBullAsyncConfiguration[] = [
      queueConfig.asProvider(),
      queueConfig().asProvider(),
      queueConfig({ prefix: 'api' }).asProvider(),
    ];
    expect(asyncOptions).toHaveLength(3);
  });

  it('resolves defaults from env', () => {
    expect(resolveConfig({}, {})()).toMatchObject({
      connection: { host: 'localhost', port: 6379 },
      extraOptions: { manualRegistration: false },
    });

    expect(
      resolveConfig(
        {},
        {
          QUEUE_REDIS_HOST: 'redis',
          QUEUE_REDIS_PORT: '6380',
          QUEUE_REDIS_USERNAME: 'user',
          QUEUE_REDIS_PASSWORD: 'secret',
          QUEUE_REDIS_DB: '2',
          QUEUE_PREFIX: 'orders',
          QUEUE_MANUAL_REGISTRATION: 'true',
        },
      )(),
    ).toMatchObject({
      connection: {
        host: 'redis',
        port: 6380,
        username: 'user',
        password: 'secret',
        db: 2,
      },
      prefix: 'orders',
      extraOptions: { manualRegistration: true },
    });
  });

  it('applies caller overrides last', () => {
    expect(
      resolveConfig(
        { connection: { host: 'override', port: 1 } },
        { QUEUE_REDIS_HOST: 'redis' },
      )(),
    ).toMatchObject({ connection: { host: 'override', port: 1 } });
  });

  it('throws on invalid env values', () => {
    expect(() => resolveConfig({}, { QUEUE_REDIS_PORT: 'nope' })()).toThrow();
    expect(() =>
      resolveConfig({}, { QUEUE_MANUAL_REGISTRATION: 'yes' })(),
    ).toThrow();
  });
});
