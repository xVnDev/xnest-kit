# I18n

Zod-validated i18n config for Nest's `I18nModule`. Validates env (enums/booleans/CSV) and provides a JSON loader by default.

## With xnest-kit

```ts
import { I18nModule } from '@nestjs/i18n';
import { Module } from '@nestjs/common';
import { i18nConfig } from 'xnest-kit/i18n';

@Module({
  // reads + validates I18N_* env (Zod); invalid values throw (fail-fast)
  imports: [I18nModule.forRootAsync(i18nConfig().asProvider())],
})
export class AppModule {}
```

```env
I18N_PATH=i18n
I18N_DEFAULT_LOCALE=en
I18N_SUPPORTED_LOCALES=en,vi
# I18N_MISSING_KEY=oops -> ZodError (invalid enum)
```

## Without xnest-kit (native NestJS)

```ts
import { I18nModule, JsonI18nLoader } from '@nestjs/i18n';
import { Module } from '@nestjs/common';
import { z } from 'zod';

const env = z
  .object({
    I18N_PATH: z.string().default('i18n'),
    I18N_WATCH: z.enum(['true', 'false', '1', '0']).default('false'),
    I18N_DEFAULT_LOCALE: z.string().default('en'),
    I18N_SUPPORTED_LOCALES: z.string().optional(),
    I18N_MISSING_KEY: z
      .enum(['fallback', 'error', 'ignore'])
      .default('fallback'),
    I18N_LOG_MISSING_KEYS: z.enum(['once', 'always', 'off']).default('once'),
    I18N_RESPONSE_HEADERS: z.enum(['true', 'false', '1', '0']).default('true'),
  })
  .parse(process.env);

@Module({
  imports: [
    I18nModule.forRoot({
      loader: new JsonI18nLoader({
        path: env.I18N_PATH,
        watch: env.I18N_WATCH === 'true' || env.I18N_WATCH === '1',
      }),
      defaultLocale: env.I18N_DEFAULT_LOCALE,
      supportedLocales: env.I18N_SUPPORTED_LOCALES?.split(','),
      missingKey: env.I18N_MISSING_KEY,
      logMissingKeys: env.I18N_LOG_MISSING_KEYS,
      responseHeaders: !(
        env.I18N_RESPONSE_HEADERS === 'false' ||
        env.I18N_RESPONSE_HEADERS === '0'
      ),
    }),
  ],
})
export class AppModule {}
```

You also need to maintain env schema/coercion/defaults and keep loader/options wiring in sync.

## Usage patterns

```ts
I18nModule.forRootAsync(i18nConfig.asProvider()); // default
I18nModule.forRootAsync(i18nConfig().asProvider()); // new namespace
I18nModule.forRootAsync(
  i18nConfig({
    loader: new JsonI18nLoader({ path: join(import.meta.dirname, 'i18n') }),
  }).asProvider(),
); // override (wins over env)
```

## Environment variables

| Variable                 | Maps to            | Default    |
| ------------------------ | ------------------ | ---------- |
| `I18N_PATH`              | loader `path`      | `i18n`     |
| `I18N_WATCH`             | loader `watch`     | `false`    |
| `I18N_DEFAULT_LOCALE`    | `defaultLocale`    | `en`       |
| `I18N_SUPPORTED_LOCALES` | `supportedLocales` | unset      |
| `I18N_MISSING_KEY`       | `missingKey`       | `fallback` |
| `I18N_LOG_MISSING_KEYS`  | `logMissingKeys`   | `once`     |
| `I18N_RESPONSE_HEADERS`  | `responseHeaders`  | `true`     |

`I18N_SUPPORTED_LOCALES` is comma-separated. Resolvers, formatters, fallbacks, and `imports` remain application options.
