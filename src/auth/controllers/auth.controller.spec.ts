import { UnauthorizedException } from '@nestjs/common';
import type { SignInService } from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';

import type { AuthUser } from '../interfaces/user.interface.js';
import type { CredentialsService } from '../services/credentials.service.js';
import { AuthController } from './auth.controller.js';

const user: AuthUser = {
  id: 'user-1',
  email: 'user@example.com',
  emailVerified: false,
  roles: ['customer'],
  name: null,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function createController() {
  const register = vi.fn().mockResolvedValue(user);
  const verify = vi.fn().mockResolvedValue(user);
  const signIn = vi.fn().mockResolvedValue({ session: { mfa: 'verified' } });
  const credentials = {
    register,
    verify,
  } as unknown as CredentialsService;
  const signInService = { signIn } as unknown as SignInService;

  return {
    controller: new AuthController(credentials, signInService),
    register,
    verify,
    signIn,
  };
}

describe('AuthController', () => {
  describe('signUp', () => {
    it('registers a user without a name and signs them in', async () => {
      const { controller, register, signIn } = createController();

      await expect(
        controller.signUp({
          email: 'new@example.com',
          password: 'password1234',
        }),
      ).resolves.toEqual(user);
      expect(register).toHaveBeenCalledWith(
        'new@example.com',
        'password1234',
        null,
      );
      expect(signIn).toHaveBeenCalledWith(user.id, { method: 'password' });
    });

    it('registers a user with a name', async () => {
      const { controller, register, signIn } = createController();

      await expect(
        controller.signUp({
          email: 'new@example.com',
          password: 'password1234',
          name: 'Ada',
        }),
      ).resolves.toEqual(user);
      expect(register).toHaveBeenCalledWith(
        'new@example.com',
        'password1234',
        'Ada',
      );
      expect(signIn).toHaveBeenCalledWith(user.id, { method: 'password' });
    });
  });

  describe('signIn', () => {
    it('rejects invalid credentials', async () => {
      const { controller, verify, signIn } = createController();
      verify.mockResolvedValue(null);

      await expect(
        controller.signIn({
          email: 'user@example.com',
          password: 'wrong-password',
        }),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        controller.signIn({
          email: 'user@example.com',
          password: 'wrong-password',
        }),
      ).rejects.toThrow('Invalid email or password');
      expect(signIn).not.toHaveBeenCalled();
    });

    it('reports a pending second factor', async () => {
      const { controller, verify, signIn } = createController();
      verify.mockResolvedValueOnce(user);
      signIn.mockResolvedValueOnce({ session: { mfa: 'pending' } });

      await expect(
        controller.signIn({
          email: 'user@example.com',
          password: 'password1234',
        }),
      ).resolves.toEqual({ mfaRequired: true });
      expect(verify).toHaveBeenCalledWith('user@example.com', 'password1234');
      expect(signIn).toHaveBeenCalledWith(user.id, { method: 'password' });
    });

    it('reports when no second factor is required', async () => {
      const { controller, verify, signIn } = createController();
      verify.mockResolvedValueOnce(user);
      signIn.mockResolvedValueOnce({ session: { mfa: 'verified' } });

      await expect(
        controller.signIn({
          email: 'user@example.com',
          password: 'password1234',
        }),
      ).resolves.toEqual({ mfaRequired: false });
    });
  });
});
