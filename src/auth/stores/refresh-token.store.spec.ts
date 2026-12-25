import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import type {
  AuthenticationStorage,
  RefreshTokenRecord,
} from '@nestjs/authentication';

import { RefreshTokenEntity } from '../entities/refresh-token.entity.js';
import { RefreshTokenFamilyEntity } from '../entities/refresh-token-family.entity.js';
import { TypeormRefreshTokenStore } from './refresh-token.store.js';

type MockQueryBuilder = {
  delete: ReturnType<typeof vi.fn>;
  where: ReturnType<typeof vi.fn>;
  andWhere: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  into: ReturnType<typeof vi.fn>;
  values: ReturnType<typeof vi.fn>;
  orIgnore: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  set: ReturnType<typeof vi.fn>;
  setLock: ReturnType<typeof vi.fn>;
  orderBy: ReturnType<typeof vi.fn>;
  execute: ReturnType<typeof vi.fn>;
  getMany: ReturnType<typeof vi.fn>;
  getExists: ReturnType<typeof vi.fn>;
};

function createQueryBuilder(
  result: {
    execute?: { affected?: number | null | undefined };
    getMany?: unknown[];
    getExists?: boolean;
  } = {},
): MockQueryBuilder {
  const qb: MockQueryBuilder = {
    delete: vi.fn(),
    where: vi.fn(),
    andWhere: vi.fn(),
    insert: vi.fn(),
    into: vi.fn(),
    values: vi.fn(),
    orIgnore: vi.fn(),
    update: vi.fn(),
    set: vi.fn(),
    setLock: vi.fn(),
    orderBy: vi.fn(),
    execute: vi.fn().mockResolvedValue(result.execute ?? { affected: 1 }),
    getMany: vi.fn().mockResolvedValue(result.getMany ?? []),
    getExists: vi.fn().mockResolvedValue(result.getExists ?? false),
  };
  const chainable = [
    'delete',
    'where',
    'andWhere',
    'insert',
    'into',
    'values',
    'orIgnore',
    'update',
    'set',
    'setLock',
    'orderBy',
  ] as const;
  for (const method of chainable) {
    qb[method].mockReturnValue(qb);
  }
  return qb;
}

type MockManager = {
  createQueryBuilder: ReturnType<typeof vi.fn>;
  upsert: ReturnType<typeof vi.fn>;
};

function createRepo() {
  const manager: MockManager = {
    createQueryBuilder: vi.fn(),
    upsert: vi.fn().mockResolvedValue(undefined),
  };
  return {
    findOne: vi.fn(),
    find: vi.fn().mockResolvedValue([]),
    insert: vi.fn().mockResolvedValue(undefined),
    create: vi.fn((value: unknown) => value),
    createQueryBuilder: vi.fn(),
    manager: {
      transaction: vi
        .fn()
        .mockImplementation(async (cb: (m: MockManager) => Promise<void>) =>
          cb(manager),
        ),
    },
    mockManager: manager,
  };
}

const registerSource = vi.fn();
const storage = {
  registerSource,
} as unknown as AuthenticationStorage;

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const expiresAt = new Date('2026-01-02T00:00:00.000Z');
const familyExpiresAt = new Date('2026-02-01T00:00:00.000Z');
const usedAt = new Date('2026-01-01T06:00:00.000Z');
const revokedAt = new Date('2026-01-01T07:00:00.000Z');

const fullRecord: RefreshTokenRecord = {
  id: 'token-1',
  familyId: 'family-1',
  userId: 'user-1',
  createdAt,
  expiresAt,
  familyExpiresAt,
  usedAt,
  claims: { scope: 'read' },
};

const minimalRecord: RefreshTokenRecord = {
  id: 'token-2',
  familyId: 'family-2',
  userId: 'user-2',
  createdAt,
  expiresAt,
  familyExpiresAt,
};

const fullRow = {
  id: 'token-1',
  familyId: 'family-1',
  userId: 'user-1',
  createdAt,
  expiresAt,
  familyExpiresAt,
  usedAt,
  claims: { scope: 'read' },
  revokedAt: null,
};

const minimalRow = {
  id: 'token-2',
  familyId: 'family-2',
  userId: 'user-2',
  createdAt,
  expiresAt,
  familyExpiresAt,
  usedAt: null,
  claims: null,
  revokedAt: null,
};

function createStore() {
  const repo = createRepo();
  const families = createRepo();
  const store = new TypeormRefreshTokenStore(
    repo as unknown as Repository<RefreshTokenEntity>,
    families as unknown as Repository<RefreshTokenFamilyEntity>,
    storage,
  );
  return { repo, families, store };
}

describe('TypeormRefreshTokenStore', () => {
  it('registers itself as the refreshTokens source', () => {
    const { store } = createStore();
    expect(registerSource).toHaveBeenCalledWith({
      refreshTokens: store,
    });
  });

  it('loads full and minimal refresh token records', async () => {
    const { repo, store } = createStore();
    repo.findOne
      .mockResolvedValueOnce(fullRow)
      .mockResolvedValueOnce(minimalRow);

    await expect(store.getRefreshToken('token-1')).resolves.toEqual(fullRecord);
    expect(repo.findOne).toHaveBeenNthCalledWith(1, {
      where: { id: 'token-1' },
    });
    await expect(store.getRefreshToken('token-2')).resolves.toEqual(
      minimalRecord,
    );
  });

  it('returns undefined when a refresh token is unknown', async () => {
    const { repo, store } = createStore();
    repo.findOne.mockResolvedValueOnce(undefined);

    await expect(store.getRefreshToken('missing')).resolves.toBeUndefined();
  });

  it('saves a refresh token and maintains its family row', async () => {
    const { repo, families, store } = createStore();
    const tokenQb = createQueryBuilder();
    const familyDeleteQb = createQueryBuilder();
    const familyInsertQb = createQueryBuilder();
    const familyUpdateQb = createQueryBuilder();
    repo.createQueryBuilder.mockReturnValueOnce(tokenQb);
    families.createQueryBuilder
      .mockReturnValueOnce(familyDeleteQb)
      .mockReturnValueOnce(familyInsertQb)
      .mockReturnValueOnce(familyUpdateQb);

    await store.saveRefreshToken(fullRecord);

    expect(tokenQb.delete).toHaveBeenCalledTimes(1);
    expect(tokenQb.where).toHaveBeenCalledWith('"familyExpiresAt" <= :now', {
      now: createdAt,
    });
    expect(familyDeleteQb.where).toHaveBeenCalledWith(
      '"familyExpiresAt" <= :now',
      { now: createdAt },
    );
    expect(familyInsertQb.insert).toHaveBeenCalledTimes(1);
    expect(familyInsertQb.into).toHaveBeenCalledWith(RefreshTokenFamilyEntity);
    expect(familyInsertQb.values).toHaveBeenCalledWith({
      familyId: 'family-1',
      userId: 'user-1',
      revokedAt: null,
      familyExpiresAt,
    });
    expect(familyInsertQb.orIgnore).toHaveBeenCalledTimes(1);
    expect(familyUpdateQb.update).toHaveBeenCalledWith(
      RefreshTokenFamilyEntity,
    );
    expect(familyUpdateQb.set).toHaveBeenCalledWith({
      familyExpiresAt,
      userId: 'user-1',
    });
    expect(familyUpdateQb.where).toHaveBeenCalledWith(
      '"familyId" = :familyId',
      { familyId: 'family-1' },
    );
    expect(repo.create).toHaveBeenCalledWith({
      id: 'token-1',
      familyId: 'family-1',
      userId: 'user-1',
      createdAt,
      expiresAt,
      familyExpiresAt,
      usedAt,
      claims: { scope: 'read' },
      revokedAt: null,
    });
    expect(repo.insert).toHaveBeenCalledWith({
      id: 'token-1',
      familyId: 'family-1',
      userId: 'user-1',
      createdAt,
      expiresAt,
      familyExpiresAt,
      usedAt,
      claims: { scope: 'read' },
      revokedAt: null,
    });
  });

  it('saves a minimal refresh token with nullable fields', async () => {
    const { repo, families, store } = createStore();
    const tokenQb = createQueryBuilder();
    const familyDeleteQb = createQueryBuilder();
    const familyInsertQb = createQueryBuilder();
    const familyUpdateQb = createQueryBuilder();
    repo.createQueryBuilder.mockReturnValueOnce(tokenQb);
    families.createQueryBuilder
      .mockReturnValueOnce(familyDeleteQb)
      .mockReturnValueOnce(familyInsertQb)
      .mockReturnValueOnce(familyUpdateQb);

    await store.saveRefreshToken(minimalRecord);

    expect(repo.create).toHaveBeenCalledWith({
      id: 'token-2',
      familyId: 'family-2',
      userId: 'user-2',
      createdAt,
      expiresAt,
      familyExpiresAt,
      usedAt: null,
      claims: null,
      revokedAt: null,
    });
  });

  it('claims an unused token and reports whether this call won', async () => {
    const { repo, store } = createStore();
    const qb = createQueryBuilder({ execute: { affected: 1 } });
    repo.createQueryBuilder.mockReturnValueOnce(qb);

    await expect(store.markRefreshTokenUsed('token-1', usedAt)).resolves.toBe(
      true,
    );
    expect(qb.update).toHaveBeenCalledWith(RefreshTokenEntity);
    expect(qb.set).toHaveBeenCalledWith({ usedAt });
    expect(qb.where).toHaveBeenCalledWith('id = :id', { id: 'token-1' });
    expect(qb.andWhere).toHaveBeenCalledWith('"usedAt" IS NULL');
  });

  it('reports false when marking a token used affects no row', async () => {
    const { repo, store } = createStore();
    repo.createQueryBuilder
      .mockReturnValueOnce(createQueryBuilder({ execute: { affected: 0 } }))
      .mockReturnValueOnce(
        createQueryBuilder({ execute: { affected: undefined } }),
      );

    await expect(store.markRefreshTokenUsed('token-1', usedAt)).resolves.toBe(
      false,
    );
    await expect(store.markRefreshTokenUsed('token-1', usedAt)).resolves.toBe(
      false,
    );
  });

  it('revokes a family with existing token rows in a transaction', async () => {
    const { repo, store } = createStore();
    repo.find.mockResolvedValueOnce([
      { id: 'token-b', userId: 'user-1', familyExpiresAt },
      { id: 'token-a', userId: 'user-1', familyExpiresAt },
    ]);
    const lockQb = createQueryBuilder();
    const tokenUpdateQb = createQueryBuilder();
    const familyUpdateQb = createQueryBuilder();
    const { mockManager } = repo;
    mockManager.createQueryBuilder
      .mockReturnValueOnce(lockQb)
      .mockReturnValueOnce(tokenUpdateQb)
      .mockReturnValueOnce(familyUpdateQb);

    await store.revokeRefreshTokenFamily('family-1');

    expect(repo.find).toHaveBeenCalledWith({
      where: { familyId: 'family-1' },
      select: { id: true, userId: true, familyExpiresAt: true },
    });
    expect(repo.manager.transaction).toHaveBeenCalledTimes(1);
    expect(lockQb.setLock).toHaveBeenCalledWith('pessimistic_write');
    expect(lockQb.where).toHaveBeenCalledWith('t.id IN (:...ids)', {
      ids: ['token-a', 'token-b'],
    });
    expect(lockQb.orderBy).toHaveBeenCalledWith('t.id', 'ASC');
    expect(lockQb.getMany).toHaveBeenCalledTimes(1);
    expect(tokenUpdateQb.update).toHaveBeenCalledWith(RefreshTokenEntity);
    expect(tokenUpdateQb.set).toHaveBeenCalledWith({
      revokedAt: expect.any(Date),
    });
    expect(tokenUpdateQb.andWhere).toHaveBeenCalledWith('"revokedAt" IS NULL');
    expect(tokenUpdateQb.execute).toHaveBeenCalledTimes(1);
    expect(mockManager.upsert).toHaveBeenCalledWith(
      RefreshTokenFamilyEntity,
      {
        familyId: 'family-1',
        userId: 'user-1',
        revokedAt: expect.any(Date),
        familyExpiresAt,
      },
      ['familyId'],
    );
    expect(familyUpdateQb.update).toHaveBeenCalledWith(
      RefreshTokenFamilyEntity,
    );
    expect(familyUpdateQb.set).toHaveBeenCalledWith({
      revokedAt: expect.any(Date),
    });
    expect(familyUpdateQb.where).toHaveBeenCalledWith(
      '"familyId" = :familyId',
      { familyId: 'family-1' },
    );
    expect(familyUpdateQb.andWhere).toHaveBeenCalledWith('"revokedAt" IS NULL');
  });

  it('revokes an empty family using defaulted user and expiry values', async () => {
    const { repo, store } = createStore();
    repo.find.mockResolvedValueOnce([]);
    const familyUpdateQb = createQueryBuilder();
    const { mockManager } = repo;
    mockManager.createQueryBuilder.mockReturnValueOnce(familyUpdateQb);

    await store.revokeRefreshTokenFamily('family-empty');

    expect(mockManager.createQueryBuilder).toHaveBeenCalledTimes(1);
    expect(mockManager.upsert).toHaveBeenCalledWith(
      RefreshTokenFamilyEntity,
      {
        familyId: 'family-empty',
        userId: null,
        revokedAt: expect.any(Date),
        familyExpiresAt: expect.any(Date),
      },
      ['familyId'],
    );
    expect(familyUpdateQb.update).toHaveBeenCalledWith(
      RefreshTokenFamilyEntity,
    );
  });

  it('treats a family with a revoked row as revoked', async () => {
    const { repo, families, store } = createStore();
    families.findOne.mockResolvedValueOnce({ revokedAt });

    await expect(store.isRefreshTokenFamilyRevoked('family-1')).resolves.toBe(
      true,
    );
    expect(repo.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('checks token rows when the family row is missing or not revoked', async () => {
    const { repo, families, store } = createStore();
    families.findOne
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({ revokedAt: null })
      .mockResolvedValueOnce({ revokedAt: null });
    const existsQb = createQueryBuilder({ getExists: true });
    const missingQb = createQueryBuilder({ getExists: false });
    repo.createQueryBuilder
      .mockReturnValueOnce(existsQb)
      .mockReturnValueOnce(missingQb);

    await expect(store.isRefreshTokenFamilyRevoked('family-1')).resolves.toBe(
      true,
    );
    expect(existsQb.where).toHaveBeenCalledWith('t.familyId = :familyId', {
      familyId: 'family-1',
    });
    expect(existsQb.andWhere).toHaveBeenCalledWith('t.revokedAt IS NOT NULL');
    expect(existsQb.getExists).toHaveBeenCalledTimes(1);

    await expect(store.isRefreshTokenFamilyRevoked('family-2')).resolves.toBe(
      false,
    );
  });

  it('revokes every family belonging to a user', async () => {
    const { repo, families, store } = createStore();
    const updateQb = createQueryBuilder();
    families.createQueryBuilder.mockReturnValueOnce(updateQb);
    repo.mockManager.createQueryBuilder.mockReturnValue(createQueryBuilder());
    repo.find.mockImplementation(async (options: unknown) => {
      const opts = options as {
        where: { userId?: string; familyId?: string };
      };
      if (opts.where.familyId) return [];
      return [
        { familyId: 'family-b' },
        { familyId: 'family-a' },
        { familyId: 'family-b' },
      ];
    });

    await store.revokeUserRefreshTokens('user-1');

    expect(repo.find).toHaveBeenNthCalledWith(1, {
      where: { userId: 'user-1' },
      select: { familyId: true },
    });
    expect(repo.manager.transaction).toHaveBeenCalledTimes(2);
    expect(families.createQueryBuilder).toHaveBeenCalledTimes(1);
    expect(updateQb.update).toHaveBeenCalledWith(RefreshTokenFamilyEntity);
    expect(updateQb.set).toHaveBeenCalledWith({
      revokedAt: expect.any(Date),
    });
    expect(updateQb.where).toHaveBeenCalledWith('"userId" = :userId', {
      userId: 'user-1',
    });
    expect(updateQb.andWhere).toHaveBeenCalledWith('"revokedAt" IS NULL');
  });

  it('revokes only family rows when a user has no token rows', async () => {
    const { repo, families, store } = createStore();
    repo.find.mockResolvedValueOnce([]);
    const updateQb = createQueryBuilder();
    families.createQueryBuilder.mockReturnValueOnce(updateQb);

    await store.revokeUserRefreshTokens('user-2');

    expect(repo.manager.transaction).not.toHaveBeenCalled();
    expect(updateQb.execute).toHaveBeenCalledTimes(1);
  });
});
