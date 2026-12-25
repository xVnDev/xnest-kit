import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import type {
  AuthenticationStorage,
  MagicLinkCodeRecord,
} from '@nestjs/authentication';

import { MagicLinkCodeEntity } from '../entities/magic-link-code.entity.js';
import { TypeormMagicLinkCodeStore } from './magic-link-code.store.js';

type MockQueryBuilder = {
  delete: ReturnType<typeof vi.fn>;
  from: ReturnType<typeof vi.fn>;
  where: ReturnType<typeof vi.fn>;
  execute: ReturnType<typeof vi.fn>;
};

function createQueryBuilder(): MockQueryBuilder {
  const qb: MockQueryBuilder = {
    delete: vi.fn(),
    from: vi.fn(),
    where: vi.fn(),
    execute: vi.fn().mockResolvedValue({ affected: 0 }),
  };
  qb.delete.mockReturnValue(qb);
  qb.from.mockReturnValue(qb);
  qb.where.mockReturnValue(qb);
  return qb;
}

function createManager() {
  return {
    createQueryBuilder: vi.fn(),
    insert: vi.fn().mockResolvedValue(undefined),
    count: vi.fn().mockResolvedValue(0),
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
  };
}

function createRepo() {
  const manager = createManager();
  return {
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
    query: vi.fn().mockResolvedValue([]),
    manager: {
      transaction: vi
        .fn()
        .mockImplementation(
          async (
            cb: (m: ReturnType<typeof createManager>) => Promise<boolean>,
          ) => cb(manager),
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

const record: MagicLinkCodeRecord = {
  id: 'code-1',
  key: 'key-1',
  hash: 'hash-1',
  linkId: 'link-1',
  email: 'user@example.com',
  attempts: 0,
  createdAt,
  expiresAt,
};

function createStore() {
  const repo = createRepo();
  const store = new TypeormMagicLinkCodeStore(
    repo as unknown as Repository<MagicLinkCodeEntity>,
    storage,
  );
  return { repo, store };
}

describe('TypeormMagicLinkCodeStore', () => {
  it('registers itself as the magicLinkCodes source', () => {
    const { store } = createStore();
    expect(registerSource).toHaveBeenCalledWith({
      magicLinkCodes: store,
    });
  });

  it('saves a code when the per-email count is within the cap', async () => {
    const { repo, store } = createStore();
    const qb = createQueryBuilder();
    const { mockManager } = repo;
    mockManager.createQueryBuilder.mockReturnValueOnce(qb);
    mockManager.count.mockResolvedValueOnce(3);

    await expect(store.saveMagicLinkCode(record, 3)).resolves.toBe(true);

    expect(qb.delete).toHaveBeenCalledTimes(1);
    expect(qb.from).toHaveBeenCalledWith(MagicLinkCodeEntity);
    expect(qb.where).toHaveBeenCalledWith('"expiresAt" <= :now', {
      now: createdAt,
    });
    expect(qb.execute).toHaveBeenCalledTimes(1);
    expect(mockManager.insert).toHaveBeenCalledWith(MagicLinkCodeEntity, {
      id: 'code-1',
      key: 'key-1',
      hash: 'hash-1',
      linkId: 'link-1',
      email: 'user@example.com',
      attempts: 0,
      createdAt,
      expiresAt,
    });
    expect(mockManager.count).toHaveBeenCalledWith(MagicLinkCodeEntity, {
      where: { email: 'user@example.com' },
    });
    expect(mockManager.delete).not.toHaveBeenCalled();
  });

  it('deletes the inserted code and returns false when over the cap', async () => {
    const { repo, store } = createStore();
    const qb = createQueryBuilder();
    const { mockManager } = repo;
    mockManager.createQueryBuilder.mockReturnValueOnce(qb);
    mockManager.count.mockResolvedValueOnce(4);

    await expect(store.saveMagicLinkCode(record, 3)).resolves.toBe(false);

    expect(mockManager.delete).toHaveBeenCalledWith(MagicLinkCodeEntity, {
      id: 'code-1',
    });
  });

  it('increments attempts for every matching code', async () => {
    const { repo, store } = createStore();
    repo.query.mockResolvedValueOnce([
      {
        id: 'code-1',
        key: 'key-1',
        hash: 'hash-1',
        linkId: 'link-1',
        email: 'user@example.com',
        attempts: '2',
        createdAt,
        expiresAt,
      },
      {
        id: 'code-2',
        key: 'key-1',
        hash: 'hash-2',
        linkId: 'link-1',
        email: 'user@example.com',
        attempts: 1,
        createdAt,
        expiresAt,
      },
    ]);

    await expect(store.attemptMagicLinkCodes('key-1')).resolves.toEqual([
      { ...record, attempts: 2 },
      { ...record, id: 'code-2', hash: 'hash-2', attempts: 1 },
    ]);
    expect(repo.query).toHaveBeenCalledWith(
      `UPDATE "auth_magic_link_codes" SET "attempts" = "attempts" + 1 WHERE "key" = $1 RETURNING *`,
      ['key-1'],
    );
  });

  it('returns an empty array when no codes match', async () => {
    const { repo, store } = createStore();
    repo.query.mockResolvedValueOnce([]);

    await expect(store.attemptMagicLinkCodes('missing')).resolves.toEqual([]);
  });

  it('deletes a magic link code', async () => {
    const { repo, store } = createStore();

    await store.deleteMagicLinkCode('code-1');

    expect(repo.delete).toHaveBeenCalledWith({ id: 'code-1' });
  });
});
