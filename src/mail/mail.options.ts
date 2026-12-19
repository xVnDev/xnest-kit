import type { MailModuleOptions, MailTransport } from '@nestjs/mail';
import {
  FileMailTransport,
  FileTemplateEngine,
  LogMailTransport,
  ResendTransport,
  SmtpTransport,
} from '@nestjs/mail';
import { z } from 'zod';

import {
  createConfigNamespace,
  withDefaultNamespace,
  type ConfigNamespace,
} from '../common/config.js';
import { zodBooleanEnv, zodIntegerEnv } from '../common/env.js';

/** Environment shape accepted by the mail config resolver. */
export type MailEnv = NodeJS.ProcessEnv;

const envSchema = z
  .object({
    MAIL_TRANSPORT: z.enum(['file', 'log', 'smtp', 'resend']).default('file'),
    MAIL_DIRECTORY: z.string().min(1).default('var/mail'),
    MAIL_LOG_BODY: zodBooleanEnv.default(true),
    SMTP_URL: z.string().min(1).optional(),
    SMTP_POOL: zodBooleanEnv.default(true),
    SMTP_START_TLS: z.enum(['required', 'opportunistic', 'never']).optional(),
    RESEND_API_KEY: z.string().min(1).optional(),
    MAIL_FROM: z.string().min(1).optional(),
    MAIL_REPLY_TO: z.string().min(1).optional(),
    MAIL_TEMPLATE_DIR: z.string().min(1).optional(),
    MAIL_TEMPLATE_LAYOUT: z.string().min(1).optional(),
    MAIL_TEMPLATE_CACHE: zodBooleanEnv.optional(),
    MAIL_RETRY_ATTEMPTS: zodIntegerEnv.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.MAIL_TRANSPORT === 'smtp' && value.SMTP_URL === undefined) {
      ctx.addIssue({
        code: 'custom',
        message: 'SMTP_URL is required when MAIL_TRANSPORT is smtp',
        path: ['SMTP_URL'],
      });
    }
    if (
      value.MAIL_TRANSPORT === 'resend' &&
      value.RESEND_API_KEY === undefined
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'RESEND_API_KEY is required when MAIL_TRANSPORT is resend',
        path: ['RESEND_API_KEY'],
      });
    }
  });

type ParsedMailEnv = z.infer<typeof envSchema>;

/** Builds the transport instance selected by the mail environment. */
function resolveTransport(parsed: ParsedMailEnv): MailTransport {
  if (parsed.MAIL_TRANSPORT === 'log') {
    return new LogMailTransport({ body: parsed.MAIL_LOG_BODY });
  }
  if (parsed.MAIL_TRANSPORT === 'smtp') {
    return new SmtpTransport({
      url: parsed.SMTP_URL ?? '',
      pool: parsed.SMTP_POOL,
      ...(parsed.SMTP_START_TLS === undefined
        ? {}
        : { startTls: parsed.SMTP_START_TLS }),
    });
  }
  if (parsed.MAIL_TRANSPORT === 'resend') {
    return new ResendTransport({ apiKey: parsed.RESEND_API_KEY ?? '' });
  }
  return new FileMailTransport({ directory: parsed.MAIL_DIRECTORY });
}

/**
 * Resolves {@link MailModuleOptions} from env defaults and overrides.
 *
 * The default `file` transport writes `.eml` files for local development; set
 * `MAIL_TRANSPORT` to `log`, `smtp` or `resend` for other environments. Pass a
 * transport instance (or a template engine instance) through `options` to
 * override the env-selected one. Caller options are applied last.
 */
function resolveDefaults(
  options: Partial<MailModuleOptions>,
  env: MailEnv,
): MailModuleOptions {
  const parsed = envSchema.parse(env);

  return {
    transport: resolveTransport(parsed),
    ...(parsed.MAIL_FROM === undefined ? {} : { from: parsed.MAIL_FROM }),
    ...(parsed.MAIL_REPLY_TO === undefined
      ? {}
      : { replyTo: parsed.MAIL_REPLY_TO }),
    ...(parsed.MAIL_TEMPLATE_DIR === undefined
      ? {}
      : {
          templates: new FileTemplateEngine({
            dir: parsed.MAIL_TEMPLATE_DIR,
            ...(parsed.MAIL_TEMPLATE_LAYOUT === undefined
              ? {}
              : { layout: parsed.MAIL_TEMPLATE_LAYOUT }),
            ...(parsed.MAIL_TEMPLATE_CACHE === undefined
              ? {}
              : { cache: parsed.MAIL_TEMPLATE_CACHE }),
          }),
        }),
    ...(parsed.MAIL_RETRY_ATTEMPTS === undefined
      ? {}
      : {
          retry:
            parsed.MAIL_RETRY_ATTEMPTS === 0
              ? false
              : parsed.MAIL_RETRY_ATTEMPTS,
        }),
    ...options,
  };
}

/** Creates a namespaced mail config from env defaults and overrides. */
export const resolveConfig = (
  options: Partial<MailModuleOptions> = {},
  env: MailEnv = process.env,
): ConfigNamespace<MailModuleOptions> =>
  createConfigNamespace('mail', () => resolveDefaults(options, env));

/** Callable config that also exposes the default namespace's `KEY`/`asProvider()`. */
export type MailConfig = typeof resolveConfig &
  ConfigNamespace<MailModuleOptions>;

const defaultNamespace = resolveConfig();

/**
 * Mail configuration for `xnest-kit/mail`.
 *
 * @example
 * ```ts
 * MailModule.forRootAsync(mailConfig.asProvider());
 * ```
 */
export const mailConfig: MailConfig = withDefaultNamespace(
  resolveConfig,
  defaultNamespace,
);
