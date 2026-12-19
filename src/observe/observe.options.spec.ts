import type { ObserveModuleAsyncOptions } from '@nestjs/observe';
import { describe, expect, it } from 'vitest';

import { observeConfig, resolveConfig } from './index.js';

describe('observeConfig', () => {
  it('is a callable namespaced config factory', () => {
    expect(typeof observeConfig).toBe('function');
    expect(typeof resolveConfig).toBe('function');
    expect(observeConfig().KEY).toBe(observeConfig.KEY);

    const provider = observeConfig.asProvider();
    expect(provider).toMatchObject({
      inject: [observeConfig.KEY],
      useFactory: expect.any(Function),
    });
    expect(provider.useFactory(observeConfig()())).toEqual(observeConfig()());

    const asyncOptions: ObserveModuleAsyncOptions[] = [
      observeConfig.asProvider(),
      observeConfig().asProvider(),
      observeConfig({ serviceId: 'orders-api' }).asProvider(),
    ];
    expect(asyncOptions).toHaveLength(3);
  });

  it('resolves defaults and env values', () => {
    expect(resolveConfig({}, {})()).toMatchObject({
      enabled: true,
      serviceId: 'xnest-kit-app',
      endpoint: 'https://observe-api.nestjs.com',
      flushInterval: 5000,
      shutdownFlushTimeout: 2000,
      runtimeMetrics: true,
      runtimeMetricsInterval: 60000,
      forwardLogs: false,
      debug: false,
    });

    expect(
      resolveConfig(
        {},
        {
          OBSERVE_ENABLED: '0',
          OBSERVE_APP_KEY: 'key',
          OBSERVE_APP_SECRET: 'secret',
          OBSERVE_SERVICE_ID: 'orders-api',
          OBSERVE_SERVICE_VERSION: '1.2.3',
          OBSERVE_ENDPOINT: 'https://proxy.example.com',
          OBSERVE_FLUSH_INTERVAL: '1000',
          OBSERVE_SHUTDOWN_FLUSH_TIMEOUT: '500',
          OBSERVE_RUNTIME_METRICS: 'false',
          OBSERVE_RUNTIME_METRICS_INTERVAL: '10000',
          OBSERVE_FORWARD_LOGS: '1',
          OBSERVE_DEBUG: 'true',
        },
      )(),
    ).toMatchObject({
      enabled: false,
      appKey: 'key',
      appSecret: 'secret',
      serviceId: 'orders-api',
      serviceVersion: '1.2.3',
      endpoint: 'https://proxy.example.com',
      flushInterval: 1000,
      shutdownFlushTimeout: 500,
      runtimeMetrics: false,
      runtimeMetricsInterval: 10000,
      forwardLogs: true,
      debug: true,
    });
  });

  it('applies caller overrides last', () => {
    expect(
      resolveConfig(
        { serviceId: 'override', runtimeMetrics: false },
        { OBSERVE_SERVICE_ID: 'env', OBSERVE_RUNTIME_METRICS: 'true' },
      )(),
    ).toMatchObject({ serviceId: 'override', runtimeMetrics: false });
  });

  it('throws on invalid env values', () => {
    expect(() => resolveConfig({}, { OBSERVE_ENABLED: 'yes' })()).toThrow();
    expect(() =>
      resolveConfig({}, { OBSERVE_FLUSH_INTERVAL: '-1' })(),
    ).toThrow();
  });
});
