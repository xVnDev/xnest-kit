import { UnauthorizedException } from '@nestjs/common';
import type { MfaService, SignInService } from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';

import type { AuthUser } from '../interfaces/user.interface.js';
import { MfaController } from './mfa.controller.js';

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
  const enroll = vi.fn().mockResolvedValue({
    secret: 'SECRET',
    uri: 'otpauth://totp/example',
  });
  const generateRecoveryCodes = vi.fn().mockResolvedValue(['code-1', 'code-2']);
  const confirmMfa = vi.fn().mockResolvedValue(true);
  const completeMfa = vi
    .fn()
    .mockResolvedValue({ session: { mfa: 'verified' } });
  const mfa = { enroll, generateRecoveryCodes } as unknown as MfaService;
  const signIn = { confirmMfa, completeMfa } as unknown as SignInService;

  return {
    controller: new MfaController(mfa, signIn),
    enroll,
    generateRecoveryCodes,
    confirmMfa,
    completeMfa,
  };
}

describe('MfaController', () => {
  it('starts enrollment for the authenticated user', async () => {
    const { controller, enroll } = createController();

    await expect(controller.enroll(user)).resolves.toEqual({
      secret: 'SECRET',
      uri: 'otpauth://totp/example',
    });
    expect(enroll).toHaveBeenCalledWith(user.id, user.email);
  });

  it('replaces the authenticator for the authenticated user', async () => {
    const { controller, enroll } = createController();

    await expect(controller.replace(user)).resolves.toEqual({
      secret: 'SECRET',
      uri: 'otpauth://totp/example',
    });
    expect(enroll).toHaveBeenCalledWith(user.id, user.email, {
      replace: true,
    });
  });

  it('confirms enrollment and returns recovery codes', async () => {
    const { controller, confirmMfa, generateRecoveryCodes } =
      createController();

    await expect(controller.confirm(user, { code: '123456' })).resolves.toEqual(
      { recoveryCodes: ['code-1', 'code-2'] },
    );
    expect(confirmMfa).toHaveBeenCalledWith(user.id, '123456');
    expect(generateRecoveryCodes).toHaveBeenCalledWith(user.id);
  });

  it('rejects an invalid confirmation code', async () => {
    const { controller, confirmMfa, generateRecoveryCodes } =
      createController();
    confirmMfa.mockResolvedValue(false);

    await expect(controller.confirm(user, { code: '000000' })).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(controller.confirm(user, { code: '000000' })).rejects.toThrow(
      'Invalid code',
    );
    expect(generateRecoveryCodes).not.toHaveBeenCalled();
  });

  it('verifies a TOTP code and returns the MFA state', async () => {
    const { controller, completeMfa } = createController();

    await expect(controller.verify({ code: '123456' })).resolves.toEqual({
      mfa: 'verified',
    });
    const args = completeMfa.mock.calls[0]?.[0];
    expect(args).toEqual({ code: '123456' });
    expect(args).not.toHaveProperty('recoveryCode');
  });

  it('verifies a recovery code and returns the MFA state', async () => {
    const { controller, completeMfa } = createController();
    completeMfa.mockResolvedValueOnce({ session: { mfa: 'pending' } });

    await expect(
      controller.verify({ recoveryCode: 'ABCD-EFGH' }),
    ).resolves.toEqual({ mfa: 'pending' });
    const args = completeMfa.mock.calls[0]?.[0];
    expect(args).toEqual({ recoveryCode: 'ABCD-EFGH' });
    expect(args).not.toHaveProperty('code');
  });

  it('rejects an invalid MFA code', async () => {
    const { controller, completeMfa } = createController();
    completeMfa.mockResolvedValue(null);

    await expect(controller.verify({})).rejects.toThrow(UnauthorizedException);
    await expect(controller.verify({})).rejects.toThrow('Invalid code');
    const args = completeMfa.mock.calls[0]?.[0];
    expect(args).toEqual({});
  });
});
