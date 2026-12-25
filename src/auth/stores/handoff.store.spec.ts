import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import type {
  AuthenticationStorage,
  HandoffRecord,
} from '@nestjs/authentication';

import { HandoffEntity } from '../entities/handoff.entity.js';
import { TypeormHandoffStore } from './handoff.store.js';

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
    findOne: vi.fn(),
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

const fullRecord: HandoffRecord = {
  id: 'handoff-1',
  userId: 'user-1',
  codeChallenge: 'challenge-1',
  method: 'magic_link',
  createdAt,
  expiresAt,
};

const minimalRecord: HandoffRecord = {
  id: 'handoff-2',
  userId: 'user-2',
  codeChallenge: 'challenge-2',
  createdAt,
  expiresAt,
};

const fullRow = {
  id: 'handoff-1',
  userId: 'user-1',
  codeChallenge: 'challenge-1',
  method: 'magic_link',
  createdAt,
  expiresAt,
};

const minimalRow = {
  id: 'handoff-2',
  userId: 'user-2',
  codeChallenge: 'challenge-2',
  method: null,
  createdAt,
  expiresAt,
};

function createStore() {
  const repo = createRepo();
  const store = new TypeormHandoffStore(
    repo as unknown as Repository<HandoffEntity>,
    storage,
  );
  return { repo, store };
}

describe('TypeormHandoffStore', () => {
  it('registers itself as the handoffs source', () => {
    const { store } = createStore();
    expect(registerSource).toHaveBeenCalledWith({ handoffs: store });
  });

  it('saves a handoff with its method', async () => {
    const { repo, store } = createStore();
    const qb = createQueryBuilder();
    repo.createQueryBuilder.mockReturnValueOnce(qb);

    await store.saveHandoff(fullRecord);

    expect(qb.delete).toHaveBeenCalledTimes(1);
    expect(qb.where).toHaveBeenCalledWith('expiresAt <= :now', {
      now: createdAt,
    });
    expect(qb.execute).toHaveBeenCalledTimes(1);
    expect(repo.insert).toHaveBeenCalledWith({
      id: 'handoff-1',
      userId: 'user-1',
      codeChallenge: 'challenge-1',
      method: 'magic_link',
      createdAt,
      expiresAt,
    });
  });

  it('saves a handoff with a null method when omitted', async () => {
    const { repo, store } = createStore();
    repo.createQueryBuilder.mockReturnValueOnce(createQueryBuilder());

    await store.saveHandoff(minimalRecord);

    expect(repo.insert).toHaveBeenCalledWith({
      id: 'handoff-2',
      userId: 'user-2',
      codeChallenge: 'challenge-2',
      method: null,
      createdAt,
      expiresAt,
    });
  });

  it('reads a handoff without spending it', async () => {
    const { repo, store } = createStore();
    repo.findOne
      .mockResolvedValueOnce(fullRow)
      .mockResolvedValueOnce(minimalRow)
      .mockResolvedValueOnce(undefined);

    await expect(store.getHandoff('handoff-1')).resolves.toEqual(fullRecord);
    expect(repo.findOne).toHaveBeenNthCalledWith(1, {
      where: { id: 'handoff-1' },
    });
    await expect(store.getHandoff('handoff-2')).resolves.toEqual(minimalRecord);
    await expect(store.getHandoff('missing')).resolves.toBeUndefined();
  });

  it('spends a handoff and maps its record', async () => {
    const { repo, store } = createStore();
    repo.query
      .mockResolvedValueOnce([fullRow])
      .mockResolvedValueOnce([minimalRow])
      .mockResolvedValueOnce([]);

    await expect(store.consumeHandoff('handoff-1')).resolves.toEqual(
      fullRecord,
    );
    expect(repo.query).toHaveBeenNthCalledWith(
      1,
      `DELETE FROM "auth_handoffs" WHERE "id" = $1 RETURNING *`,
      ['handoff-1'],
    );
    await expect(store.consumeHandoff('handoff-2')).resolves.toEqual(
      minimalRecord,
    );
    await expect(store.consumeHandoff('missing')).resolves.toBeUndefined();
  });
});
