import { ConflictException } from '@nestjs/common';
import type { PasswordHasher } from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';

import type { AuthUser } from '../interfaces/user.interface.js';
import { CredentialsService } from './credentials.service.js';
import type { PasswordBreachService } from './password-breach.service.js';
import type { UsersService } from './users.service.js';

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

function createCredentials(breach?: Partial<PasswordBreachService>) {
  const findByEmail = vi.fn().mockResolvedValue(null);
  const create = vi.fn().mockResolvedValue(user);
  const findCredentials = vi.fn().mockResolvedValue(null);
  const updatePasswordHash = vi.fn().mockResolvedValue(undefined);
  const hash = vi.fn().mockResolvedValue('$scrypt$new');
  const verify = vi.fn().mockResolvedValue(false);
  const needsRehash = vi.fn().mockReturnValue(false);

  const users = {
    findByEmail,
    create,
    findCredentials,
    updatePasswordHash,
  } as unknown as UsersService;
  const passwordHasher = {
    hash,
    verify,
    needsRehash,
  } as unknown as PasswordHasher;
  const assertNotBreached = vi
    .fn<() => Promise<void>>()
    .mockResolvedValue(undefined);
  const passwordBreach = {
    assertNotBreached,
    ...breach,
  } as unknown as PasswordBreachService;

  return {
    service: new CredentialsService(users, passwordHasher, passwordBreach),
    findByEmail,
    create,
    findCredentials,
    updatePasswordHash,
    hash,
    verify,
    needsRehash,
    assertNotBreached,
  };
}

describe('CredentialsService.register', () => {
  it('checks for breached passwords before hashing', async () => {
    const { service, findByEmail, create, hash, assertNotBreached } =
      createCredentials();

    await expect(
      service.register('user@example.com', 'password123'),
    ).resolves.toEqual(user);

    expect(findByEmail).toHaveBeenCalledWith('user@example.com');
    expect(assertNotBreached).toHaveBeenCalledWith('password123');
    expect(hash).toHaveBeenCalledWith('password123');
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('does not hash a breached password', async () => {
    const assertNotBreached = vi
      .fn<() => Promise<void>>()
      .mockRejectedValue(new Error('breached'));
    const { service, hash } = createCredentials({ assertNotBreached });

    await expect(
      service.register('user@example.com', 'password123'),
    ).rejects.toThrow('breached');
    expect(hash).not.toHaveBeenCalled();
  });

  it('skips the check for duplicate emails', async () => {
    const { service, findByEmail, assertNotBreached } = createCredentials();
    findByEmail.mockResolvedValueOnce(user);

    await expect(
      service.register('user@example.com', 'password123'),
    ).rejects.toThrow(ConflictException);
    expect(assertNotBreached).not.toHaveBeenCalled();
  });

  it('works without the optional breach service', async () => {
    const findByEmail = vi.fn().mockResolvedValue(null);
    const create = vi.fn().mockResolvedValue(user);
    const hash = vi.fn().mockResolvedValue('$scrypt$...');
    const service = new CredentialsService(
      { findByEmail, create } as unknown as UsersService,
      { hash } as unknown as PasswordHasher,
    );

    await expect(
      service.register('user@example.com', 'password123'),
    ).resolves.toEqual(user);
  });
});

describe('CredentialsService.verify', () => {
  it('returns null for an unknown email', async () => {
    const { service, findCredentials, verify } = createCredentials();

    await expect(
      service.verify('unknown@example.com', 'password123'),
    ).resolves.toBeNull();
    expect(findCredentials).toHaveBeenCalledWith('unknown@example.com');
    expect(verify).toHaveBeenCalledWith('password123', undefined);
  });

  it('returns null for a wrong password', async () => {
    const { service, findCredentials, verify, needsRehash } =
      createCredentials();
    findCredentials.mockResolvedValueOnce({
      user,
      passwordHash: '$scrypt$stored',
    });

    await expect(
      service.verify('user@example.com', 'wrong'),
    ).resolves.toBeNull();
    expect(findCredentials).toHaveBeenCalledWith('user@example.com');
    expect(verify).toHaveBeenCalledWith('wrong', '$scrypt$stored');
    expect(needsRehash).not.toHaveBeenCalled();
  });

  it('returns the user for valid credentials without rehashing', async () => {
    const {
      service,
      findCredentials,
      verify,
      needsRehash,
      updatePasswordHash,
    } = createCredentials();
    findCredentials.mockResolvedValueOnce({
      user,
      passwordHash: '$scrypt$stored',
    });
    verify.mockResolvedValueOnce(true);

    await expect(
      service.verify('user@example.com', 'password123'),
    ).resolves.toEqual(user);
    expect(needsRehash).toHaveBeenCalledWith('$scrypt$stored');
    expect(updatePasswordHash).not.toHaveBeenCalled();
  });

  it('upgrades outdated password hashes while the plaintext is available', async () => {
    const {
      service,
      findCredentials,
      verify,
      needsRehash,
      updatePasswordHash,
      hash,
    } = createCredentials();
    findCredentials.mockResolvedValueOnce({
      user,
      passwordHash: '$scrypt$old',
    });
    verify.mockResolvedValueOnce(true);
    needsRehash.mockReturnValueOnce(true);

    await expect(
      service.verify('user@example.com', 'password123'),
    ).resolves.toEqual(user);
    expect(hash).toHaveBeenCalledWith('password123');
    expect(updatePasswordHash).toHaveBeenCalledWith('user-1', '$scrypt$new');
  });
});

describe('CredentialsService.hash', () => {
  it('delegates hashing to PasswordHasher', async () => {
    const { service, hash } = createCredentials();

    await expect(service.hash('password123')).resolves.toBe('$scrypt$new');
    expect(hash).toHaveBeenCalledWith('password123');
  });
});
