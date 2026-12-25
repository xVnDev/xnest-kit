import type { AuthenticationRegistry } from '@nestjs/authentication';
import type { Mailer } from '@nestjs/mail';
import { describe, expect, it, vi } from 'vitest';

import type { AuthUser } from '../interfaces/user.interface.js';
import { MagicLinkHandlerImpl } from './magic-link.handler.js';
import type { UsersService } from './users.service.js';

const baseUser: AuthUser = {
  id: 'user-1',
  email: 'user@example.com',
  emailVerified: true,
  roles: ['customer'],
  name: null,
  isActive: true,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

function createHandler(mailer?: Partial<Mailer>) {
  const findByEmail = vi.fn().mockResolvedValue(null);
  const create = vi.fn().mockResolvedValue(baseUser);
  const users = { findByEmail, create } as unknown as UsersService;
  const registerHandler = vi.fn();
  const registry = { registerHandler } as unknown as AuthenticationRegistry;
  const send = vi.fn().mockResolvedValue(undefined);
  const mailerInstance =
    mailer === undefined
      ? undefined
      : ({ send, ...mailer } as unknown as Mailer);
  const handler = new MagicLinkHandlerImpl(users, mailerInstance, registry);

  return { handler, registerHandler, send, findByEmail, create };
}

const link = {
  email: 'user@example.com',
  url: 'https://app.example.com/magic?token=abc',
  expiresAt: new Date('2026-01-01T00:00:00.000Z'),
};

describe('MagicLinkHandlerImpl', () => {
  it('registers itself with the authentication registry', () => {
    const { handler, registerHandler } = createHandler();

    expect(registerHandler).toHaveBeenCalledWith('magicLink', handler);
  });

  describe('send', () => {
    it('skips delivery when no mailer is configured', async () => {
      const { handler } = createHandler();

      await expect(handler.send(link)).resolves.toBeUndefined();
    });

    it('sends the link without a code', async () => {
      const { handler, send } = createHandler({});

      await expect(handler.send(link)).resolves.toBeUndefined();

      expect(send).toHaveBeenCalledWith({
        to: 'user@example.com',
        subject: 'Your sign-in link',
        text: 'Sign in: https://app.example.com/magic?token=abc',
        html: '<p>Sign in:</p><p><a href="https://app.example.com/magic?token=abc">https://app.example.com/magic?token=abc</a></p>',
      });
    });

    it('includes the optional one-time code', async () => {
      const { handler, send } = createHandler({});

      await expect(
        handler.send({ ...link, code: '123456' }),
      ).resolves.toBeUndefined();

      expect(send).toHaveBeenCalledWith({
        to: 'user@example.com',
        subject: 'Your sign-in link',
        text: 'Sign in: https://app.example.com/magic?token=abc\nCode: 123456',
        html: '<p>Sign in:</p><p><a href="https://app.example.com/magic?token=abc">https://app.example.com/magic?token=abc</a></p><p>Code: <strong>123456</strong></p>',
      });
    });
  });

  describe('resolveUser', () => {
    it('returns an existing verified account', async () => {
      const { handler, findByEmail, create } = createHandler();
      findByEmail.mockResolvedValueOnce(baseUser);

      await expect(handler.resolveUser('user@example.com')).resolves.toEqual({
        id: 'user-1',
        email: 'user@example.com',
      });
      expect(create).not.toHaveBeenCalled();
    });

    it('refuses an existing account with an unverified email', async () => {
      const { handler, findByEmail, create } = createHandler();
      findByEmail.mockResolvedValueOnce({
        ...baseUser,
        emailVerified: false,
      });

      await expect(handler.resolveUser('user@example.com')).resolves.toBeNull();
      expect(create).not.toHaveBeenCalled();
    });

    it('creates a verified customer account for a new email', async () => {
      const { handler, findByEmail, create } = createHandler();
      findByEmail.mockResolvedValueOnce(null);
      create.mockResolvedValueOnce({
        ...baseUser,
        id: 'new-1',
        email: 'new@example.com',
      });

      await expect(handler.resolveUser('new@example.com')).resolves.toEqual({
        id: 'new-1',
        email: 'new@example.com',
      });
      expect(create).toHaveBeenCalledWith({
        email: 'new@example.com',
        emailVerified: true,
        roles: ['customer'],
      });
    });
  });
});
