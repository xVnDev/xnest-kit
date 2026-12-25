import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import type {
  AuthenticationStorage,
  MagicLinkRecord,
} from '@nestjs/authentication';

import { MagicLinkEntity } from '../entities/magic-link.entity.js';
import { TypeormMagicLinkStore } from './magic-link.store.js';

type MockQueryBuilder = {
  delete: ReturnType<typeof vi.fn>;
  where: ReturnType<typeof vi.fn>;
  execute: ReturnType<typeof vi.fn>;
};

function createQueryBuilder(): MockQueryBuilder {
  const qb: MockQueryBuilder = {
    delete: vi.fn(),
    where: vi.fn(),
    execute: vi.fn().mockResolvedValue({ affected: 0 }),
  };
  qb.delete.mockReturnValue(qb);
  qb.where.mockReturnValue(qb);
  return qb;
}

function createRepo() {
  return {
    insert: vi.fn().mockResolvedValue(undefined),
    query: vi.fn().mockResolvedValue([]),
    createQueryBuilder: vi.fn(),
  };
}

const registerSource = vi.fn();
const storage = {
  registerSource,
} as unknown as AuthenticationStorage;

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const expiresAt = new Date('2026-01-02T00:00:00.000Z');

const fullRecord: MagicLinkRecord = {
  id: 'link-1',
  email: 'user@example.com',
  createdAt,
  expiresAt,
  redirectTo: '/dashboard',
};

const minimalRecord: MagicLinkRecord = {
  id: 'link-2',
  email: 'other@example.com',
  createdAt,
  expiresAt,
};

function createStore() {
  const repo = createRepo();
  const store = new TypeormMagicLinkStore(
    repo as unknown as Repository<MagicLinkEntity>,
    storage,
  );
  return { repo, store };
}

describe('TypeormMagicLinkStore', () => {
  it('registers itself as the magicLinks source', () => {
    const { store } = createStore();
    expect(registerSource).toHaveBeenCalledWith({
      magicLinks: store,
    });
  });

  it('saves a magic link with a redirect and one without', async () => {
    const { repo, store } = createStore();
    const qb = createQueryBuilder();
    repo.createQueryBuilder.mockReturnValue(qb);

    await store.saveMagicLink(fullRecord);
    await store.saveMagicLink(minimalRecord);

    expect(repo.createQueryBuilder).toHaveBeenCalledTimes(2);
    expect(qb.delete).toHaveBeenCalledTimes(2);
    expect(qb.where).toHaveBeenNthCalledWith(1, 'expiresAt <= :now', {
      now: createdAt,
    });
    expect(qb.execute).toHaveBeenCalledTimes(2);
    expect(repo.insert).toHaveBeenNthCalledWith(1, {
      id: 'link-1',
      email: 'user@example.com',
      createdAt,
      expiresAt,
      redirectTo: '/dashboard',
    });
    expect(repo.insert).toHaveBeenNthCalledWith(2, {
      id: 'link-2',
      email: 'other@example.com',
      createdAt,
      expiresAt,
      redirectTo: null,
    });
  });

  it('consumes a magic link with and without a redirect', async () => {
    const { repo, store } = createStore();
    repo.query
      .mockResolvedValueOnce([
        {
          id: 'link-1',
          email: 'user@example.com',
          createdAt,
          expiresAt,
          redirectTo: '/dashboard',
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'link-2',
          email: 'other@example.com',
          createdAt,
          expiresAt,
          redirectTo: null,
        },
      ])
      .mockResolvedValueOnce([]);

    await expect(store.consumeMagicLink('link-1')).resolves.toEqual(fullRecord);
    expect(repo.query).toHaveBeenNthCalledWith(
      1,
      `DELETE FROM "auth_magic_links" WHERE "id" = $1 RETURNING *`,
      ['link-1'],
    );
    await expect(store.consumeMagicLink('link-2')).resolves.toEqual(
      minimalRecord,
    );
    await expect(store.consumeMagicLink('missing')).resolves.toBeUndefined();
  });
});
