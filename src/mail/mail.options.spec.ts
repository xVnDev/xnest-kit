import type { MailModuleAsyncOptions } from '@nestjs/mail';
import {
  FileMailTransport,
  FileTemplateEngine,
  LogMailTransport,
  ResendTransport,
  SmtpTransport,
} from '@nestjs/mail';
import { describe, expect, it } from 'vitest';

import { mailConfig, resolveConfig } from './index.js';

describe('mailConfig', () => {
  it('is a callable namespaced config factory', () => {
    expect(typeof mailConfig).toBe('function');
    expect(typeof resolveConfig).toBe('function');
    expect(mailConfig().KEY).toBe(mailConfig.KEY);

    const provider = mailConfig.asProvider();
    expect(provider).toMatchObject({
      inject: [mailConfig.KEY],
      useFactory: expect.any(Function),
    });
    const resolved = mailConfig()();
    expect(provider.useFactory(resolved)).toBe(resolved);

    const asyncOptions: MailModuleAsyncOptions[] = [
      mailConfig.asProvider(),
      mailConfig().asProvider(),
      mailConfig({ from: 'App <app@example.com>' }).asProvider(),
    ];
    expect(asyncOptions).toHaveLength(3);
  });

  it('resolves the default file transport and common options', () => {
    expect(resolveConfig({}, {})().transport).toBeInstanceOf(FileMailTransport);

    expect(
      resolveConfig(
        {},
        {
          MAIL_FROM: 'App <app@example.com>',
          MAIL_REPLY_TO: 'Help <help@example.com>',
          MAIL_RETRY_ATTEMPTS: '3',
        },
      )(),
    ).toMatchObject({
      from: 'App <app@example.com>',
      replyTo: 'Help <help@example.com>',
      retry: 3,
    });
  });

  it('selects transports from env', () => {
    expect(
      resolveConfig({}, { MAIL_TRANSPORT: 'log', MAIL_LOG_BODY: 'false' })()
        .transport,
    ).toBeInstanceOf(LogMailTransport);
    expect(
      resolveConfig(
        {},
        {
          MAIL_TRANSPORT: 'smtp',
          SMTP_URL: 'smtp://localhost:587',
          SMTP_START_TLS: 'required',
        },
      )().transport,
    ).toBeInstanceOf(SmtpTransport);
    expect(
      resolveConfig(
        {},
        { MAIL_TRANSPORT: 'resend', RESEND_API_KEY: 're_test' },
      )().transport,
    ).toBeInstanceOf(ResendTransport);
  });

  it('builds a template engine and disables retries on zero', () => {
    const resolved = resolveConfig(
      {},
      {
        MAIL_TEMPLATE_DIR: 'mail/templates',
        MAIL_TEMPLATE_LAYOUT: 'layout',
        MAIL_TEMPLATE_CACHE: '1',
        MAIL_RETRY_ATTEMPTS: '0',
      },
    )();

    expect(resolved.templates).toBeInstanceOf(FileTemplateEngine);
    expect(resolved.retry).toBe(false);
  });

  it('builds a template engine with default layout and cache', () => {
    const resolved = resolveConfig(
      {},
      { MAIL_TEMPLATE_DIR: 'mail/templates' },
    )();

    expect(resolved.templates).toBeInstanceOf(FileTemplateEngine);
  });

  it('applies caller overrides last', () => {
    const transport = new LogMailTransport();
    expect(
      resolveConfig(
        { transport, from: 'Override <override@example.com>' },
        { MAIL_TRANSPORT: 'smtp', SMTP_URL: 'smtp://localhost:587' },
      )(),
    ).toMatchObject({ transport, from: 'Override <override@example.com>' });
  });

  it('throws when required transport env values are missing or invalid', () => {
    expect(() => resolveConfig({}, { MAIL_TRANSPORT: 'smtp' })()).toThrow();
    expect(() => resolveConfig({}, { MAIL_TRANSPORT: 'resend' })()).toThrow();
    expect(() => resolveConfig({}, { MAIL_LOG_BODY: 'yes' })()).toThrow();
  });
});
