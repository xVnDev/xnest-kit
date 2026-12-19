# Observe

Zod-validated config for NestJS Observe's `ObserveModule`. Validates env (booleans/numbers/required shapes) and builds `ObserveOptions`; it does not wrap Observe.

## With xnest-kit

```ts
import { createObserveModule } from '@nestjs/observe';
import { Module } from '@nestjs/common';
import { observeConfig } from 'xnest-kit/observe';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  // reads + validates OBSERVE_* env (Zod); invalid values throw (fail-fast)
  imports: [ObserveModule.forRootAsync(observeConfig.asProvider())],
})
export class AppModule {}
```

```env
OBSERVE_APP_KEY=...
OBSERVE_APP_SECRET=...
OBSERVE_SERVICE_ID=my-api
# OBSERVE_FLUSH_INTERVAL=abc -> ZodError (invalid integer)
```

## Without xnest-kit (native NestJS)

```ts
import { createObserveModule } from '@nestjs/observe';
import { Module } from '@nestjs/common';
import { z } from 'zod';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

const env = z
  .object({
    OBSERVE_ENABLED: z.enum(['true', 'false', '1', '0']).default('true'),
    OBSERVE_APP_KEY: z.string().optional(),
    OBSERVE_APP_SECRET: z.string().optional(),
    OBSERVE_SERVICE_ID: z.string().default('xnest-kit-app'),
    OBSERVE_SERVICE_VERSION: z.string().optional(),
    OBSERVE_ENDPOINT: z.string().default('https://observe-api.nestjs.com'),
    OBSERVE_FLUSH_INTERVAL: z.coerce.number().int().min(0).default(5000),
    OBSERVE_SHUTDOWN_FLUSH_TIMEOUT: z.coerce
      .number()
      .int()
      .min(0)
      .default(2000),
    OBSERVE_RUNTIME_METRICS: z
      .enum(['true', 'false', '1', '0'])
      .default('true'),
    OBSERVE_RUNTIME_METRICS_INTERVAL: z.coerce
      .number()
      .int()
      .min(0)
      .default(60000),
    OBSERVE_FORWARD_LOGS: z.enum(['true', 'false', '1', '0']).default('false'),
    OBSERVE_DEBUG: z.enum(['true', 'false', '1', '0']).default('false'),
  })
  .parse(process.env);

@Module({
  imports: [
    ObserveModule.forRootAsync({
      useFactory: () => ({
        enabled: env.OBSERVE_ENABLED === 'true' || env.OBSERVE_ENABLED === '1',
        appKey: env.OBSERVE_APP_KEY,
        appSecret: env.OBSERVE_APP_SECRET,
        serviceId: env.OBSERVE_SERVICE_ID,
        serviceVersion: env.OBSERVE_SERVICE_VERSION,
        endpoint: env.OBSERVE_ENDPOINT,
        flushInterval: env.OBSERVE_FLUSH_INTERVAL,
        shutdownFlushTimeout: env.OBSERVE_SHUTDOWN_FLUSH_TIMEOUT,
        runtimeMetrics:
          env.OBSERVE_RUNTIME_METRICS === 'true' ||
          env.OBSERVE_RUNTIME_METRICS === '1',
        runtimeMetricsInterval: env.OBSERVE_RUNTIME_METRICS_INTERVAL,
        forwardLogs:
          env.OBSERVE_FORWARD_LOGS === 'true' ||
          env.OBSERVE_FORWARD_LOGS === '1',
        debug: env.OBSERVE_DEBUG === 'true' || env.OBSERVE_DEBUG === '1',
      }),
    }),
  ],
})
export class AppModule {}
```

You also need to maintain env schema/coercion/defaults and keep option names in sync.

## Usage patterns

```ts
ObserveModule.forRootAsync(observeConfig.asProvider()); // default
ObserveModule.forRootAsync(observeConfig().asProvider()); // new namespace
ObserveModule.forRootAsync(observeConfig({ debug: true }).asProvider()); // override (wins over env)
```

## Notes

- Pass `instrument: ObserveInstrument` to `NestFactory.create()` and call `app.enableShutdownHooks()` so buffered telemetry is flushed.
- Set real Observe credentials (`npx @nestjs/observe link` can write them to `.env`).

## Environment variables

| Variable                           | Maps to                  | Default                          |
| ---------------------------------- | ------------------------ | -------------------------------- |
| `OBSERVE_ENABLED`                  | `enabled`                | `true`                           |
| `OBSERVE_APP_KEY`                  | `appKey`                 | unset                            |
| `OBSERVE_APP_SECRET`               | `appSecret`              | unset                            |
| `OBSERVE_SERVICE_ID`               | `serviceId`              | `xnest-kit-app`                  |
| `OBSERVE_SERVICE_VERSION`          | `serviceVersion`         | SDK inference                    |
| `OBSERVE_ENDPOINT`                 | `endpoint`               | `https://observe-api.nestjs.com` |
| `OBSERVE_FLUSH_INTERVAL`           | `flushInterval`          | `5000`                           |
| `OBSERVE_SHUTDOWN_FLUSH_TIMEOUT`   | `shutdownFlushTimeout`   | `2000`                           |
| `OBSERVE_RUNTIME_METRICS`          | `runtimeMetrics`         | `true`                           |
| `OBSERVE_RUNTIME_METRICS_INTERVAL` | `runtimeMetricsInterval` | `60000`                          |
| `OBSERVE_FORWARD_LOGS`             | `forwardLogs`            | `false`                          |
| `OBSERVE_DEBUG`                    | `debug`                  | `false`                          |
