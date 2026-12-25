import { BadRequestException, ConflictException } from '@nestjs/common';
import type { EmailVerificationService } from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';

import type { AuthUser } from '../interfaces/user.interface.js';
import { EmailVerificationController } from './email-verification.controller.js';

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
  const send = vi.fn().mockResolvedValue({ expiresAt: new Date() });
  const verify = vi.fn().mockResolvedValue({
    userId: user.id,
    email: user.email,
  });
  const service = { send, verify } as unknown as EmailVerificationService;

  return {
    controller: new EmailVerificationController(service),
    send,
    verify,
  };
}

describe('EmailVerificationController', () => {
  it('sends a verification link for an unverified address', async () => {
    const { controller, send } = createController();

    await expect(controller.resend(user)).resolves.toBeUndefined();
    expect(send).toHaveBeenCalledWith({ id: user.id, email: user.email });
  });

  it('rejects resend when the address is already verified', async () => {
    const { controller, send } = createController();

    await expect(
      controller.resend({ ...user, emailVerified: true }),
    ).rejects.toThrow(ConflictException);
    expect(send).not.toHaveBeenCalled();
  });

  it('verifies an email token', async () => {
    const { controller, verify } = createController();

    await expect(controller.verify({ token: 'token-1' })).resolves.toEqual({
      email: user.email,
      emailVerified: true,
    });
    expect(verify).toHaveBeenCalledWith('token-1');
  });

  it('rejects an invalid verification token', async () => {
    const { controller, verify } = createController();
    verify.mockResolvedValue(null);

    await expect(controller.verify({ token: 'bad-token' })).rejects.toThrow(
      BadRequestException,
    );
    await expect(controller.verify({ token: 'bad-token' })).rejects.toThrow(
      'Invalid or expired link',
    );
  });
});
