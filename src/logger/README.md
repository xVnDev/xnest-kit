# Logger

Ready-to-use Nest `ConsoleLoggerOptions` with production JSON logging and secret redaction by default.

## With xnest-kit

```ts
import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { loggerConfig } from 'xnest-kit/logger';

const app = await NestFactory.create(AppModule, {
  logger: new ConsoleLogger(loggerConfig()),
});
```

## Without xnest-kit (native NestJS)

```ts
import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

const isProd = process.env.NODE_ENV === 'production';

const app = await NestFactory.create(AppModule, {
  logger: new ConsoleLogger({
    json: isProd,
    colors: !isProd,
    redact: {
      paths: [
        'password',
        'token',
        'authorization',
        'cookie',
        'req.headers.authorization',
        'req.headers.cookie',
        // ...keep this list complete and consistent across apps
      ],
      censor: '[REDACTED]',
    },
  }),
});
```

You also need to maintain the redaction list (nested paths/case rules) and environment defaults yourself.

## Overrides

```ts
loggerConfig({ json: false }, process.env);
loggerConfig({ redact: { paths: ['password', 'apiKey'], censor: '***' } });
```

## Notes

- JSON is enabled in production (`NODE_ENV=production`) by default.
- Default redaction covers common secret fields (password/token/secret/api key/authorization/cookie-style keys, including nested request header paths).
- Accepts standard Nest `ConsoleLoggerOptions` overrides.
