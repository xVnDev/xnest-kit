import type {
  ApiKeyRecord,
  AuthenticationRegistry,
} from '@nestjs/authentication';
import type { Repository } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';

import type { ResolvedXNestAuthModuleOptions } from '../auth.options.js';
import { ApiKeyEntity } from '../entities/api-key.entity.js';
import type { UserEntity } from '../entities/user.entity.js';
import type { AuthUser } from '../interfaces/user.interface.js';
import type { UsersService } from '../services/users.service.js';
import { TypeormApiKeyProvider } from './api-key.provider.js';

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

function createRow(overrides: Partial<ApiKeyEntity> = {}): ApiKeyEntity {
  return {
    id: 'key-1',
    userId: 'user-1',
    user: {} as UserEntity,
    hash: 'hash-1',
    name: 'CI key',
    expiresAt: null,
    revokedAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}

function createProvider(options?: ResolvedXNestAuthModuleOptions) {
  const findOne = vi.fn();
  const insert = vi.fn().mockResolvedValue(undefined);
  const find = vi.fn().mockResolvedValue([]);
  const update = vi.fn();
  const findById = vi.fn();
  const registerProvider = vi.fn();

  const repo = {
    findOne,
    insert,
    find,
    update,
  } as unknown as Repository<ApiKeyEntity>;
  const users = { findById } as unknown as UsersService;
  const registry = { registerProvider } as unknown as AuthenticationRegistry;
  const provider = new TypeormApiKeyProvider(repo, users, registry, options);

  return {
    provider,
    repo: { findOne, insert, find, update },
    findById,
    registerProvider,
  };
}

describe('TypeormApiKeyProvider', () => {
  it('registers itself third in the credential chain with default options', () => {
    const { provider, registerProvider } = createProvider();

    expect(registerProvider).toHaveBeenCalledWith(provider, { order: 2 });
    expect(provider.challenge()).toBe('Bearer realm="api"');
    expect(provider.generate().key).toMatch(/^xnk_[0-9a-f]{16}_/);
  });

  it('uses configured API key prefix and realm', () => {
    const { provider } = createProvider({
      apiKey: { prefix: 'cat', realm: 'partner' },
    } as ResolvedXNestAuthModuleOptions);

    expect(provider.challenge()).toBe('Bearer realm="partner"');
    expect(provider.generate().key).toMatch(/^cat_[0-9a-f]{16}_/);
  });

  it('falls back when apiKey options are partially specified', () => {
    const prefixOnly = createProvider({
      apiKey: { prefix: 'cat' },
    } as ResolvedXNestAuthModuleOptions).provider;
    const realmOnly = createProvider({
      apiKey: { realm: 'partner' },
    } as ResolvedXNestAuthModuleOptions).provider;
    const emptyApiKey = createProvider({
      apiKey: {},
    } as ResolvedXNestAuthModuleOptions).provider;

    expect(prefixOnly.challenge()).toBe('Bearer realm="api"');
    expect(prefixOnly.generate().key).toMatch(/^cat_/);
    expect(realmOnly.challenge()).toBe('Bearer realm="partner"');
    expect(realmOnly.generate().key).toMatch(/^xnk_/);
    expect(emptyApiKey.challenge()).toBe('Bearer realm="api"');
    expect(emptyApiKey.generate().key).toMatch(/^xnk_/);
  });

  describe('findKey', () => {
    it('returns null when no active key matches', async () => {
      const { provider, repo, findById } = createProvider();
      repo.findOne.mockResolvedValueOnce(null);

      await expect(provider.findKey('key-1')).resolves.toBeNull();
      expect(repo.findOne).toHaveBeenCalledWith({
        where: { id: 'key-1', revokedAt: expect.anything() },
      });
      expect(findById).not.toHaveBeenCalled();
    });

    it('returns the key record when the key and owner are active', async () => {
      const { provider, repo, findById } = createProvider();
      const row = createRow();
      repo.findOne.mockResolvedValueOnce(row);
      findById.mockResolvedValueOnce(user);

      await expect(provider.findKey('key-1')).resolves.toEqual({
        hash: 'hash-1',
        user,
        expiresAt: null,
      } satisfies ApiKeyRecord<AuthUser>);
      expect(findById).toHaveBeenCalledWith('user-1');
    });

    it('returns a future expiry with the key record', async () => {
      const { provider, repo, findById } = createProvider();
      const expiresAt = new Date(Date.now() + 60_000);
      repo.findOne.mockResolvedValueOnce(createRow({ expiresAt }));
      findById.mockResolvedValueOnce(user);

      await expect(provider.findKey('key-1')).resolves.toEqual({
        hash: 'hash-1',
        user,
        expiresAt,
      });
    });

    it('returns null for an expired key without loading its user', async () => {
      const { provider, repo, findById } = createProvider();
      repo.findOne.mockResolvedValueOnce(
        createRow({ expiresAt: new Date(Date.now() - 60_000) }),
      );

      await expect(provider.findKey('key-1')).resolves.toBeNull();
      expect(findById).not.toHaveBeenCalled();
    });

    it('returns null when the owner no longer exists', async () => {
      const { provider, repo, findById } = createProvider();
      repo.findOne.mockResolvedValueOnce(createRow());
      findById.mockResolvedValueOnce(null);

      await expect(provider.findKey('key-1')).resolves.toBeNull();
    });

    it('returns null when the owner is inactive', async () => {
      const { provider, repo, findById } = createProvider();
      repo.findOne.mockResolvedValueOnce(createRow());
      findById.mockResolvedValueOnce({ ...user, isActive: false });

      await expect(provider.findKey('key-1')).resolves.toBeNull();
    });
  });

  describe('createForUser', () => {
    it('generates and persists a key without optional metadata', async () => {
      const { provider, repo } = createProvider();
      const generated = {
        key: 'xnk_abc_secret',
        id: 'abc',
        hash: 'hash-abc',
      };
      vi.spyOn(provider, 'generate').mockReturnValueOnce(generated);

      await expect(provider.createForUser('user-1')).resolves.toEqual({
        ...generated,
        userId: 'user-1',
        name: null,
        expiresAt: null,
      });
      expect(repo.insert).toHaveBeenCalledWith({
        id: 'abc',
        userId: 'user-1',
        hash: 'hash-abc',
        name: null,
        expiresAt: null,
        revokedAt: null,
      });
    });

    it('persists a label and expiry when provided', async () => {
      const { provider, repo } = createProvider();
      const generated = {
        key: 'xnk_abc_secret',
        id: 'abc',
        hash: 'hash-abc',
      };
      vi.spyOn(provider, 'generate').mockReturnValueOnce(generated);
      const expiresAt = new Date(Date.now() + 60_000);

      await expect(
        provider.createForUser('user-1', 'CI key', expiresAt),
      ).resolves.toEqual({
        ...generated,
        userId: 'user-1',
        name: 'CI key',
        expiresAt,
      });
      expect(repo.insert).toHaveBeenCalledWith({
        id: 'abc',
        userId: 'user-1',
        hash: 'hash-abc',
        name: 'CI key',
        expiresAt,
        revokedAt: null,
      });
    });
  });

  describe('listForUser', () => {
    it('lists active keys without hashes, newest first', async () => {
      const { provider, repo } = createProvider();
      const rows = [createRow()];
      repo.find.mockResolvedValueOnce(rows);

      await expect(provider.listForUser('user-1')).resolves.toBe(rows);
      expect(repo.find).toHaveBeenCalledWith({
        where: { userId: 'user-1', revokedAt: expect.anything() },
        order: { createdAt: 'DESC' },
        select: {
          id: true,
          userId: true,
          name: true,
          expiresAt: true,
          createdAt: true,
          revokedAt: true,
        },
      });
    });
  });

  describe('revoke', () => {
    it('returns true when an active key was revoked', async () => {
      const { provider, repo } = createProvider();
      repo.update.mockResolvedValueOnce({ affected: 1 });

      await expect(provider.revoke('key-1', 'user-1')).resolves.toBe(true);
      expect(repo.update).toHaveBeenCalledWith(
        { id: 'key-1', userId: 'user-1', revokedAt: expect.anything() },
        { revokedAt: expect.any(Date) },
      );
    });

    it('returns false when no active key matched', async () => {
      const { provider, repo } = createProvider();
      repo.update.mockResolvedValueOnce({ affected: 0 });

      await expect(provider.revoke('key-1', 'user-1')).resolves.toBe(false);
    });

    it('returns false when the update reports no affected count', async () => {
      const { provider, repo } = createProvider();
      repo.update.mockResolvedValueOnce({});

      await expect(provider.revoke('key-1', 'user-1')).resolves.toBe(false);
    });
  });
});
