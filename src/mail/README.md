# Mail

Zod-validated mail config for Nest's `MailModule`. Validates env, selects a transport (`file`/`log`/`smtp`/`resend`), and wires common defaults.

## With xnest-kit

```ts
import { MailModule } from '@nestjs/mail';
import { Module } from '@nestjs/common';
import { mailConfig } from 'xnest-kit/mail';

@Module({
  // reads + validates MAIL_* / SMTP_* / RESEND_* env (Zod); invalid values throw
  imports: [MailModule.forRootAsync(mailConfig.asProvider())],
})
export class AppModule {}
```

```env
MAIL_TRANSPORT=smtp
SMTP_URL=smtp://user:pass@mail.example.com:587
MAIL_FROM=App <app@example.com>
# MAIL_TRANSPORT=smtp without SMTP_URL -> ZodError (required)
```

## Without xnest-kit (native NestJS)

```ts
import {
  MailModule,
  FileMailTransport,
  LogMailTransport,
  SmtpTransport,
  ResendTransport,
} from '@nestjs/mail';
import { Module } from '@nestjs/common';
import { z } from 'zod';

// manual env parsing + validation (you maintain this)
const env = z
  .object({
    MAIL_TRANSPORT: z.enum(['file', 'log', 'smtp', 'resend']).default('file'),
    MAIL_DIRECTORY: z.string().default('var/mail'),
    MAIL_LOG_BODY: z.enum(['true', 'false', '1', '0']).default('true'),
    SMTP_URL: z.string().min(1).optional(),
    SMTP_POOL: z.enum(['true', 'false', '1', '0']).default('true'),
    RESEND_API_KEY: z.string().min(1).optional(),
    MAIL_FROM: z.string().optional(),
    MAIL_REPLY_TO: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.MAIL_TRANSPORT === 'smtp' && !v.SMTP_URL)
      ctx.addIssue({ code: 'custom', message: 'SMTP_URL is required' });
    if (v.MAIL_TRANSPORT === 'resend' && !v.RESEND_API_KEY)
      ctx.addIssue({ code: 'custom', message: 'RESEND_API_KEY is required' });
  })
  .parse(process.env);

function createTransport() {
  switch (env.MAIL_TRANSPORT) {
    case 'log':
      return new LogMailTransport({
        logBody: env.MAIL_LOG_BODY === 'true' || env.MAIL_LOG_BODY === '1',
      });
    case 'smtp':
      return new SmtpTransport({
        url: env.SMTP_URL!,
        pool: env.SMTP_POOL === 'true' || env.SMTP_POOL === '1',
      });
    case 'resend':
      return new ResendTransport({ apiKey: env.RESEND_API_KEY! });
    default:
      return new FileMailTransport({ directory: env.MAIL_DIRECTORY });
  }
}

@Module({
  imports: [
    MailModule.forRoot({
      transport: createTransport(),
      from: env.MAIL_FROM,
      replyTo: env.MAIL_REPLY_TO,
    }),
  ],
})
export class AppModule {}
```

You also need to maintain env schema/coercion/defaults, enforce required transport vars (e.g. `SMTP_URL`/`RESEND_API_KEY`), and wire template/retry options consistently.

## Usage patterns

```ts
MailModule.forRootAsync(mailConfig.asProvider()); // default
MailModule.forRootAsync(mailConfig().asProvider()); // new namespace
MailModule.forRootAsync(
  mailConfig({ from: 'App <app@example.com>' }).asProvider(),
); // override (wins over env)
```

## Environment variables

| Variable               | Maps to                                  | Default    |
| ---------------------- | ---------------------------------------- | ---------- |
| `MAIL_TRANSPORT`       | transport (`file`/`log`/`smtp`/`resend`) | `file`     |
| `MAIL_DIRECTORY`       | `FileMailTransport` directory            | `var/mail` |
| `MAIL_LOG_BODY`        | `LogMailTransport` body logs             | `true`     |
| `SMTP_URL`             | `SmtpTransport` URL                      | unset      |
| `SMTP_POOL`            | `SmtpTransport` pool                     | `true`     |
| `SMTP_START_TLS`       | `SmtpTransport` `startTls`               | unset      |
| `RESEND_API_KEY`       | `ResendTransport` API key                | unset      |
| `MAIL_FROM`            | `from`                                   | unset      |
| `MAIL_REPLY_TO`        | `replyTo`                                | unset      |
| `MAIL_TEMPLATE_DIR`    | `FileTemplateEngine` directory           | unset      |
| `MAIL_TEMPLATE_LAYOUT` | `FileTemplateEngine` layout              | unset      |
| `MAIL_TEMPLATE_CACHE`  | `FileTemplateEngine` cache               | unset      |
| `MAIL_RETRY_ATTEMPTS`  | `retry` (`0` disables retries)           | unset      |

`SMTP_URL` is required when `MAIL_TRANSPORT=smtp`; `RESEND_API_KEY` is required when `MAIL_TRANSPORT=resend`.
