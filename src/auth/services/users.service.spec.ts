import type { Repository } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';

import type { UserEntity } from '../entities/user.entity.js';
import type { UserIdentityEntity } from '../entities/user-identity.entity.js';
import type { AuthUser } from '../interfaces/user.interface.js';
import { UsersService } from './users.service.js';

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const updatedAt = new Date('2026-01-02T00:00:00.000Z');

function makeRow(overrides: Partial<UserEntity> = {}): UserEntity {
  return {
    id: 'user-1',
    email: 'user@example.com',
    emailVerified: false,
    passwordHash: null,
    roles: ['customer'],
    name: null,
    isActive: true,
    identities: [],
    createdAt,
    updatedAt,
    ...overrides,
  };
}

const expectedUser: AuthUser = {
  id: 'user-1',
  email: 'user@example.com',
  emailVerified: false,
  roles: ['customer'],
  name: null,
  isActive: true,
  createdAt,
  updatedAt,
};

function createService() {
  const repoCreate = vi
    .fn<(input: Partial<UserEntity>) => UserEntity>()
    .mockImplementation((input) => input as UserEntity);
  const repoSave = vi
    .fn<(row: UserEntity) => Promise<UserEntity>>()
    .mockImplementation(async (row) => row);
  const repoFindOne = vi
    .fn<Repository<UserEntity>['findOne']>()
    .mockResolvedValue(null);
  const repoUpdate = vi
    .fn<Repository<UserEntity>['update']>()
    .mockResolvedValue({ affected: 1 } as never);
  const repo = {
    create: repoCreate,
    save: repoSave,
    findOne: repoFindOne,
    update: repoUpdate,
  } as unknown as Repository<UserEntity>;

  const identityFindOne = vi
    .fn<Repository<UserIdentityEntity>['findOne']>()
    .mockResolvedValue(null);
  const identityInsert = vi
    .fn<Repository<UserIdentityEntity>['insert']>()
    .mockResolvedValue({} as never);
  const identities = {
    findOne: identityFindOne,
    insert: identityInsert,
  } as unknown as Repository<UserIdentityEntity>;

  const service = new UsersService(repo, identities);

  return {
    service,
    repoCreate,
    repoSave,
    repoFindOne,
    repoUpdate,
    identityFindOne,
    identityInsert,
  };
}

describe('UsersService', () => {
  describe('create', () => {
    it('applies defaults and normalizes the email', async () => {
      const { service, repoCreate } = createService();

      await expect(
        service.create({ email: '  Foo@Example.COM ' }),
      ).resolves.toMatchObject({
        email: 'foo@example.com',
        emailVerified: false,
        roles: ['customer'],
        name: null,
        isActive: true,
      });

      expect(repoCreate).toHaveBeenCalledWith({
        id: expect.any(String),
        email: 'foo@example.com',
        passwordHash: null,
        emailVerified: false,
        roles: ['customer'],
        name: null,
        isActive: true,
      });
    });

    it('preserves explicit input fields', async () => {
      const { service, repoCreate } = createService();

      await service.create({
        email: 'Admin@Example.com',
        passwordHash: '$scrypt$hash',
        emailVerified: true,
        roles: ['admin'],
        name: 'Alice',
        isActive: false,
      });

      expect(repoCreate).toHaveBeenCalledWith({
        id: expect.any(String),
        email: 'admin@example.com',
        passwordHash: '$scrypt$hash',
        emailVerified: true,
        roles: ['admin'],
        name: 'Alice',
        isActive: false,
      });
    });
  });

  describe('findById', () => {
    it('returns null when the user does not exist', async () => {
      const { service } = createService();

      await expect(service.findById('missing')).resolves.toBeNull();
    });

    it('maps the entity to a public user', async () => {
      const { service, repoFindOne } = createService();
      repoFindOne.mockResolvedValueOnce(makeRow());

      await expect(service.findById('user-1')).resolves.toEqual(expectedUser);
      expect(repoFindOne).toHaveBeenCalledWith({ where: { id: 'user-1' } });
    });

    it('falls back to empty roles and a null name', async () => {
      const { service, repoFindOne } = createService();
      repoFindOne.mockResolvedValueOnce(
        makeRow({
          roles: undefined as unknown as string[],
          name: undefined as unknown as string | null,
        }),
      );

      await expect(service.findById('user-1')).resolves.toMatchObject({
        roles: [],
        name: null,
      });
    });
  });

  describe('findByEmail', () => {
    it('returns null when no user matches', async () => {
      const { service } = createService();

      await expect(
        service.findByEmail('missing@example.com'),
      ).resolves.toBeNull();
    });

    it('normalizes the email before lookup and returns the user', async () => {
      const { service, repoFindOne } = createService();
      repoFindOne.mockResolvedValueOnce(makeRow());

      await expect(service.findByEmail('  Foo@Example.COM ')).resolves.toEqual(
        expectedUser,
      );
      expect(repoFindOne).toHaveBeenCalledWith({
        where: { email: 'foo@example.com' },
      });
    });
  });

  describe('findCredentials', () => {
    it('returns null when the user does not exist', async () => {
      const { service } = createService();

      await expect(
        service.findCredentials('missing@example.com'),
      ).resolves.toBeNull();
    });

    it('returns the user and stored password hash', async () => {
      const { service, repoFindOne } = createService();
      repoFindOne.mockResolvedValueOnce(
        makeRow({ passwordHash: '$scrypt$hash' }),
      );

      await expect(
        service.findCredentials('User@Example.com'),
      ).resolves.toEqual({ user: expectedUser, passwordHash: '$scrypt$hash' });
      expect(repoFindOne).toHaveBeenCalledWith({
        where: { email: 'user@example.com' },
      });
    });

    it('returns a null hash when the entity has no password', async () => {
      const { service, repoFindOne } = createService();
      repoFindOne.mockResolvedValueOnce(
        makeRow({ passwordHash: undefined as unknown as string | null }),
      );

      await expect(
        service.findCredentials('user@example.com'),
      ).resolves.toEqual({ user: expectedUser, passwordHash: null });
    });
  });

  describe('markEmailVerified', () => {
    it('returns true when the conditional update affected a row', async () => {
      const { service, repoUpdate } = createService();

      await expect(
        service.markEmailVerified('user-1', ' Foo@Example.com '),
      ).resolves.toBe(true);
      expect(repoUpdate).toHaveBeenCalledWith(
        { id: 'user-1', email: 'foo@example.com' },
        { emailVerified: true },
      );
    });

    it('returns false when no row was affected', async () => {
      const { service, repoUpdate } = createService();
      repoUpdate.mockResolvedValueOnce({ affected: 0 } as never);

      await expect(
        service.markEmailVerified('user-1', 'user@example.com'),
      ).resolves.toBe(false);
    });

    it('returns false when the affected count is missing', async () => {
      const { service, repoUpdate } = createService();
      repoUpdate.mockResolvedValueOnce({ affected: undefined } as never);

      await expect(
        service.markEmailVerified('user-1', 'user@example.com'),
      ).resolves.toBe(false);
    });
  });

  describe('updateEmail', () => {
    it('returns null when the user does not exist', async () => {
      const { service, repoSave } = createService();

      await expect(
        service.updateEmail('missing', 'new@example.com'),
      ).resolves.toBeNull();
      expect(repoSave).not.toHaveBeenCalled();
    });

    it('normalizes the new email and resets verification', async () => {
      const { service, repoFindOne, repoSave } = createService();
      const row = makeRow({ emailVerified: true });
      repoFindOne.mockResolvedValueOnce(row);

      await expect(
        service.updateEmail('user-1', ' New@Example.com '),
      ).resolves.toMatchObject({
        email: 'new@example.com',
        emailVerified: false,
      });
      expect(row.email).toBe('new@example.com');
      expect(row.emailVerified).toBe(false);
      expect(repoSave).toHaveBeenCalledWith(row);
    });
  });

  describe('updatePasswordHash', () => {
    it('updates the stored password hash', async () => {
      const { service, repoUpdate } = createService();

      await expect(
        service.updatePasswordHash('user-1', '$scrypt$new'),
      ).resolves.toBeUndefined();

      expect(repoUpdate).toHaveBeenCalledWith(
        { id: 'user-1' },
        { passwordHash: '$scrypt$new' },
      );
    });
  });

  describe('findOrCreateForOidc', () => {
    it('throws when the profile has no email', async () => {
      const { service, repoFindOne, repoCreate } = createService();

      await expect(service.findOrCreateForOidc({})).rejects.toThrow(
        'OIDC profile has no email',
      );
      expect(repoFindOne).not.toHaveBeenCalled();
      expect(repoCreate).not.toHaveBeenCalled();
    });

    it('returns an existing user without creating another', async () => {
      const { service, repoFindOne, repoCreate } = createService();
      repoFindOne.mockResolvedValueOnce(makeRow());

      await expect(
        service.findOrCreateForOidc({ email: 'user@example.com' }),
      ).resolves.toEqual(expectedUser);
      expect(repoCreate).not.toHaveBeenCalled();
    });

    it('creates a user with default profile values', async () => {
      const { service, repoFindOne, repoCreate } = createService();
      repoFindOne.mockResolvedValueOnce(null);

      await expect(
        service.findOrCreateForOidc({ email: 'New@Example.com' }),
      ).resolves.toMatchObject({
        email: 'new@example.com',
        emailVerified: false,
        name: null,
      });
      expect(repoCreate).toHaveBeenCalledWith({
        id: expect.any(String),
        email: 'new@example.com',
        emailVerified: false,
        name: null,
        passwordHash: null,
        roles: ['customer'],
        isActive: true,
      });
    });

    it('creates a user with the provided verification and name', async () => {
      const { service, repoFindOne, repoCreate } = createService();
      repoFindOne.mockResolvedValueOnce(null);

      await service.findOrCreateForOidc({
        email: 'new@example.com',
        emailVerified: true,
        name: 'Alice',
      });

      expect(repoCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          emailVerified: true,
          name: 'Alice',
        }),
      );
    });
  });

  describe('findByIdentity', () => {
    it('returns null when no identity matches', async () => {
      const { service, repoFindOne } = createService();

      await expect(
        service.findByIdentity('google', 'sub-1'),
      ).resolves.toBeNull();
      expect(repoFindOne).not.toHaveBeenCalled();
    });

    it('returns the linked user when the identity and user exist', async () => {
      const { service, identityFindOne, repoFindOne } = createService();
      identityFindOne.mockResolvedValueOnce({
        userId: 'user-1',
      } as UserIdentityEntity);
      repoFindOne.mockResolvedValueOnce(makeRow());

      await expect(service.findByIdentity('google', 'sub-1')).resolves.toEqual(
        expectedUser,
      );
      expect(identityFindOne).toHaveBeenCalledWith({
        where: { provider: 'google', providerSubject: 'sub-1' },
      });
    });

    it('returns null when the linked user no longer exists', async () => {
      const { service, identityFindOne } = createService();
      identityFindOne.mockResolvedValueOnce({
        userId: 'gone',
      } as UserIdentityEntity);

      await expect(
        service.findByIdentity('google', 'sub-1'),
      ).resolves.toBeNull();
    });
  });

  describe('linkIdentity', () => {
    it('inserts a new identity and returns the linked user', async () => {
      const { service, identityFindOne, identityInsert, repoFindOne } =
        createService();
      identityFindOne.mockResolvedValueOnce(null);
      repoFindOne.mockResolvedValueOnce(makeRow());

      await expect(
        service.linkIdentity('user-1', 'google', 'sub-1'),
      ).resolves.toEqual(expectedUser);
      expect(identityInsert).toHaveBeenCalledWith({
        userId: 'user-1',
        provider: 'google',
        providerSubject: 'sub-1',
      });
    });

    it('reuses an existing identity without inserting again', async () => {
      const { service, identityFindOne, identityInsert, repoFindOne } =
        createService();
      identityFindOne.mockResolvedValueOnce({
        userId: 'user-1',
      } as UserIdentityEntity);
      repoFindOne.mockResolvedValueOnce(makeRow());

      await expect(
        service.linkIdentity('user-1', 'google', 'sub-1'),
      ).resolves.toEqual(expectedUser);
      expect(identityInsert).not.toHaveBeenCalled();
    });

    it('returns null when the target user does not exist', async () => {
      const { service, identityFindOne } = createService();
      identityFindOne.mockResolvedValueOnce(null);

      await expect(
        service.linkIdentity('missing', 'google', 'sub-1'),
      ).resolves.toBeNull();
    });
  });
});
