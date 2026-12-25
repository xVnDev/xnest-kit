import { UnauthorizedException } from '@nestjs/common';
import type { TokenService } from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';

import type { AuthUser } from '../interfaces/user.interface.js';
import type { CredentialsService } from '../services/credentials.service.js';
import { TokensController } from './tokens.controller.js';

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
  const verify = vi.fn().mockResolvedValue(user);
  const issue = vi.fn().mockResolvedValue({
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
    expiresIn: 900,
  });
  const refresh = vi.fn().mockResolvedValue({
    accessToken: 'access-token-2',
    refreshToken: 'refresh-token-2',
    expiresIn: 900,
  });
  const revoke = vi.fn().mockResolvedValue(true);
  const credentials = { verify } as unknown as CredentialsService;
  const tokenService = { issue, refresh, revoke } as unknown as TokenService;

  return {
    controller: new TokensController(credentials, tokenService),
    verify,
    issue,
    refresh,
    revoke,
  };
}

describe('TokensController', () => {
  it('issues tokens for valid credentials', async () => {
    const { controller, verify, issue } = createController();

    await expect(
      controller.issue({
        email: 'user@example.com',
        password: 'password1234',
      }),
    ).resolves.toEqual({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      expiresIn: 900,
    });
    expect(verify).toHaveBeenCalledWith('user@example.com', 'password1234');
    expect(issue).toHaveBeenCalledWith(user.id, {
      method: 'password',
      claims: { amr: ['pwd'] },
    });
  });

  it('rejects invalid credentials', async () => {
    const { controller, verify, issue } = createController();
    verify.mockResolvedValue(null);

    await expect(
      controller.issue({
        email: 'user@example.com',
        password: 'wrong-password',
      }),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      controller.issue({
        email: 'user@example.com',
        password: 'wrong-password',
      }),
    ).rejects.toThrow('Invalid email or password');
    expect(issue).not.toHaveBeenCalled();
  });

  it('refreshes tokens', async () => {
    const { controller, refresh } = createController();

    await expect(
      controller.refresh({ refreshToken: 'refresh-token' }),
    ).resolves.toEqual({
      accessToken: 'access-token-2',
      refreshToken: 'refresh-token-2',
      expiresIn: 900,
    });
    expect(refresh).toHaveBeenCalledWith('refresh-token');
  });

  it('revokes a refresh token', async () => {
    const { controller, revoke } = createController();

    await expect(
      controller.revoke({ refreshToken: 'refresh-token' }),
    ).resolves.toBeUndefined();
    expect(revoke).toHaveBeenCalledWith('refresh-token');
  });
});
