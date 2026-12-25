import { describe, expect, it, vi } from 'vitest';

import type { AuthUser } from '../interfaces/user.interface.js';
import type { TypeormApiKeyProvider } from '../providers/api-key.provider.js';
import { ApiKeyController } from './api-key.controller.js';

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
  const createForUser = vi.fn().mockResolvedValue({ id: 'key-1' });
  const listForUser = vi.fn().mockResolvedValue([{ id: 'key-1' }]);
  const revoke = vi.fn().mockResolvedValue(true);
  const provider = {
    createForUser,
    listForUser,
    revoke,
  } as unknown as TypeormApiKeyProvider;

  return {
    controller: new ApiKeyController(provider),
    createForUser,
    listForUser,
    revoke,
  };
}

describe('ApiKeyController', () => {
  it('creates API keys without name or expiry', async () => {
    const { controller, createForUser } = createController();

    await expect(controller.create(user, {})).resolves.toEqual({ id: 'key-1' });
    expect(createForUser).toHaveBeenCalledWith(user.id, null, null);
  });

  it('creates API keys with a name and expiry', async () => {
    const now = 1_700_000_000_000;
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(now);
    const { controller, createForUser } = createController();

    await expect(
      controller.create(user, { name: 'Partner', expiresInDays: 30 }),
    ).resolves.toEqual({ id: 'key-1' });
    expect(createForUser).toHaveBeenCalledWith(
      user.id,
      'Partner',
      new Date(now + 30 * 24 * 60 * 60 * 1000),
    );
    nowSpy.mockRestore();
  });

  it('lists API keys for the user', async () => {
    const { controller, listForUser } = createController();

    await expect(controller.list(user)).resolves.toEqual([{ id: 'key-1' }]);
    expect(listForUser).toHaveBeenCalledWith(user.id);
  });

  it('revokes API keys for the user', async () => {
    const { controller, revoke } = createController();
    revoke.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    await expect(controller.revoke(user, 'key-1')).resolves.toEqual({
      revoked: true,
    });
    await expect(controller.revoke(user, 'key-2')).resolves.toEqual({
      revoked: false,
    });
    expect(revoke).toHaveBeenNthCalledWith(1, 'key-1', user.id);
    expect(revoke).toHaveBeenNthCalledWith(2, 'key-2', user.id);
  });
});
