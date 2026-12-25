import type {
  AuthenticationRegistry,
  EmailVerificationLink,
} from '@nestjs/authentication';
import type { Mailer } from '@nestjs/mail';
import { describe, expect, it, vi } from 'vitest';

import { EmailVerificationHandlerImpl } from './email-verification.handler.js';
import type { UsersService } from './users.service.js';

function createHandler(mailer?: Partial<Mailer>) {
  const markEmailVerified = vi.fn().mockResolvedValue(true);
  const users = { markEmailVerified } as unknown as UsersService;
  const registerHandler = vi.fn();
  const registry = { registerHandler } as unknown as AuthenticationRegistry;
  const send = vi.fn().mockResolvedValue(undefined);
  const mailerInstance =
    mailer === undefined
      ? undefined
      : ({ send, ...mailer } as unknown as Mailer);
  const handler = new EmailVerificationHandlerImpl(
    users,
    mailerInstance,
    registry,
  );

  return { handler, registerHandler, send, markEmailVerified };
}

const link: EmailVerificationLink = {
  userId: 'user-1',
  email: 'user@example.com',
  url: 'https://app.example.com/verify?token=abc',
  expiresAt: new Date('2026-01-01T00:00:00.000Z'),
};

describe('EmailVerificationHandlerImpl', () => {
  it('registers itself with the authentication registry', () => {
    const { handler, registerHandler } = createHandler();

    expect(registerHandler).toHaveBeenCalledWith('emailVerification', handler);
  });

  it('skips delivery when no mailer is configured', async () => {
    const { handler } = createHandler();

    await expect(handler.send(link)).resolves.toBeUndefined();
  });

  it('sends the verification link through the mailer', async () => {
    const { handler, send } = createHandler({});

    await expect(handler.send(link)).resolves.toBeUndefined();

    expect(send).toHaveBeenCalledWith({
      to: 'user@example.com',
      subject: 'Verify your email',
      text: 'Verify your email: https://app.example.com/verify?token=abc',
      html: '<p>Verify your email:</p><p><a href="https://app.example.com/verify?token=abc">https://app.example.com/verify?token=abc</a></p>',
    });
  });

  it('delegates email verification state updates to the users service', async () => {
    const { handler, markEmailVerified } = createHandler();

    await expect(
      handler.markVerified('user-1', 'user@example.com'),
    ).resolves.toBe(true);

    expect(markEmailVerified).toHaveBeenCalledWith(
      'user-1',
      'user@example.com',
    );
  });
});
