import type { PasswordResetService } from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';

import { PasswordResetController } from './password-reset.controller.js';

function createController() {
  const request = vi.fn();
  const reset = vi.fn().mockResolvedValue({ userId: 'user-1' });
  const service = { request, reset } as unknown as PasswordResetService;

  return {
    controller: new PasswordResetController(service),
    request,
    reset,
  };
}

describe('PasswordResetController', () => {
  it('requests a password reset without awaiting the service', () => {
    const { controller, request } = createController();

    expect(controller.forgot({ email: 'user@example.com' })).toBeUndefined();
    expect(request).toHaveBeenCalledWith('user@example.com');
  });

  it('resets a password with sign-in requested', async () => {
    const { controller, reset } = createController();

    await expect(
      controller.reset({
        token: 'token-1',
        password: 'new-password-123',
        signIn: true,
      }),
    ).resolves.toEqual({ userId: 'user-1' });
    expect(reset).toHaveBeenCalledWith('token-1', 'new-password-123', {
      signIn: true,
    });
  });

  it('defaults signIn to false when omitted', async () => {
    const { controller, reset } = createController();

    await expect(
      controller.reset({
        token: 'token-1',
        password: 'new-password-123',
      }),
    ).resolves.toEqual({ userId: 'user-1' });
    expect(reset).toHaveBeenCalledWith('token-1', 'new-password-123', {
      signIn: false,
    });
  });
});
