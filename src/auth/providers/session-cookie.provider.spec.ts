import type {
  AuthenticationRegistry,
  SessionRecord,
} from '@nestjs/authentication';
import type { UsersService } from '../services/users.service.js';
import type { AuthUser } from '../interfaces/user.interface.js';
import { describe, expect, it, vi } from 'vitest';

import { SessionCookieAuthProvider } from './session-cookie.provider.js';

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
  const provider = new SessionCookieAuthProvider(users, registry);
  return { provider, findById, registerProvider };
}

describe('SessionCookieAuthProvider', () => {
  it('registers itself first in the credential chain', () => {
    const { provider, registerProvider } = createProvider();

    expect(registerProvider).toHaveBeenCalledWith(provider, { order: 0 });
  });

  it('resolves the session user through UsersService', async () => {
    const { provider, findById } = createProvider();
    findById.mockResolvedValueOnce(user);
    const session = { userId: 'user-1' } as SessionRecord;

    await expect(provider.validate(session)).resolves.toBe(user);
    expect(findById).toHaveBeenCalledWith('user-1');
  });

  it('returns null when the session user no longer exists', async () => {
    const { provider, findById } = createProvider();
    findById.mockResolvedValueOnce(null);
    const session = { userId: 'missing-user' } as SessionRecord;

    await expect(provider.validate(session)).resolves.toBeNull();
    expect(findById).toHaveBeenCalledWith('missing-user');
  });
});
