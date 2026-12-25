import type {
  AuthenticationRegistry,
  PasswordResetLink,
} from '@nestjs/authentication';
import type { Mailer } from '@nestjs/mail';
import { describe, expect, it, vi } from 'vitest';

import type { AuthUser } from '../interfaces/user.interface.js';
import { PasswordResetHandlerImpl } from './password-reset.handler.js';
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
  const findCredentials = vi.fn().mockResolvedValue(null);
  const updatePasswordHash = vi.fn().mockResolvedValue(undefined);
  const users = {
    findCredentials,
    updatePasswordHash,
  } as unknown as UsersService;
  const registerHandler = vi.fn();
  const registry = { registerHandler } as unknown as AuthenticationRegistry;
  const send = vi.fn().mockResolvedValue(undefined);
  const mailerInstance =
    mailer === undefined
      ? undefined
      : ({ send, ...mailer } as unknown as Mailer);
  const handler = new PasswordResetHandlerImpl(users, mailerInstance, registry);

  return {
    handler,
    registerHandler,
    send,
    findCredentials,
    updatePasswordHash,
  };
}

const link: PasswordResetLink = {
  userId: 'user-1',
  email: 'user@example.com',
  url: 'https://app.example.com/reset?token=abc',
  expiresAt: new Date('2026-01-01T00:00:00.000Z'),
};

describe('PasswordResetHandlerImpl', () => {
  it('registers itself with the authentication registry', () => {
    const { handler, registerHandler } = createHandler();

    expect(registerHandler).toHaveBeenCalledWith('passwordReset', handler);
  });

  describe('findUser', () => {
    it('returns null when no credentials are found', async () => {
      const { handler, findCredentials } = createHandler();

      await expect(handler.findUser('unknown@example.com')).resolves.toBeNull();
      expect(findCredentials).toHaveBeenCalledWith('unknown@example.com');
    });

    it('returns the account with its stored password hash', async () => {
      const { handler, findCredentials } = createHandler();
      findCredentials.mockResolvedValueOnce({
        user: baseUser,
        passwordHash: '$scrypt$hash',
      });

      await expect(handler.findUser('user@example.com')).resolves.toEqual({
        id: 'user-1',
        email: 'user@example.com',
        passwordHash: '$scrypt$hash',
      });
    });

    it('returns a null hash for passwordless accounts', async () => {
      const { handler, findCredentials } = createHandler();
      findCredentials.mockResolvedValueOnce({
        user: baseUser,
        passwordHash: null,
      });

      await expect(handler.findUser('user@example.com')).resolves.toEqual({
        id: 'user-1',
        email: 'user@example.com',
        passwordHash: null,
      });
    });
  });

  describe('send', () => {
    it('skips delivery when no mailer is configured', async () => {
      const { handler } = createHandler();

      await expect(handler.send(link)).resolves.toBeUndefined();
    });

    it('sends the password-reset link through the mailer', async () => {
      const { handler, send } = createHandler({});

      await expect(handler.send(link)).resolves.toBeUndefined();

      expect(send).toHaveBeenCalledWith({
        to: 'user@example.com',
        subject: 'Reset your password',
        text: 'Reset your password: https://app.example.com/reset?token=abc',
        html: '<p>Reset your password:</p><p><a href="https://app.example.com/reset?token=abc">https://app.example.com/reset?token=abc</a></p>',
      });
    });
  });

  describe('updatePassword', () => {
    it('persists the new password hash through the users service', async () => {
      const { handler, updatePasswordHash } = createHandler();

      await expect(
        handler.updatePassword('user-1', '$scrypt$new'),
      ).resolves.toBeUndefined();

      expect(updatePasswordHash).toHaveBeenCalledWith('user-1', '$scrypt$new');
    });
  });
});
