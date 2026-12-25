import type { AuthenticationRegistry, JwtClaims } from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';

import type { AuthUser } from '../interfaces/user.interface.js';
import type { UsersService } from '../services/users.service.js';
import { JwtBearerAuthProvider } from './jwt-bearer.provider.js';

const user: AuthUser = {
  id: 'user-1',
  email: 'user@example.com',
  emailVerified: true,
  roles: ['customer'],
  name: 'User',
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function createProvider() {
  const findById = vi.fn();
  const registerProvider = vi.fn();
  const users = { findById } as unknown as UsersService;
  const registry = { registerProvider } as unknown as AuthenticationRegistry;
  const provider = new JwtBearerAuthProvider(users, registry);
  return { provider, findById, registerProvider };
}

describe('JwtBearerAuthProvider', () => {
  it('registers itself after the session provider', () => {
    const { provider, registerProvider } = createProvider();

    expect(registerProvider).toHaveBeenCalledWith(provider, { order: 1 });
  });

  it('resolves the user named by the sub claim', async () => {
    const { provider, findById } = createProvider();
    findById.mockResolvedValueOnce(user);

    await expect(
      provider.validate({ sub: 'user-1' } as JwtClaims),
    ).resolves.toBe(user);
    expect(findById).toHaveBeenCalledWith('user-1');
  });

  it('returns null when the sub claim is missing', async () => {
    const { provider, findById } = createProvider();

    await expect(provider.validate({} as JwtClaims)).resolves.toBeNull();
    expect(findById).not.toHaveBeenCalled();
  });

  it('returns null when the user was deleted', async () => {
    const { provider, findById } = createProvider();
    findById.mockResolvedValueOnce(null);

    await expect(
      provider.validate({ sub: 'deleted-user' } as JwtClaims),
    ).resolves.toBeNull();
    expect(findById).toHaveBeenCalledWith('deleted-user');
  });
});
