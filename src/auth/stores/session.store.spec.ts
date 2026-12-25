import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import type {
  AuthenticationStorage,
  SessionRecord,
} from '@nestjs/authentication';

import { SessionEntity } from '../entities/session.entity.js';
import { TypeormSessionStore } from './session.store.js';

type MockQueryBuilder = {
  delete: ReturnType<typeof vi.fn>;
  where: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  set: ReturnType<typeof vi.fn>;
  andWhere: ReturnType<typeof vi.fn>;
  execute: ReturnType<typeof vi.fn>;
};

function createQueryBuilder(
  result: { affected?: number } = { affected: 1 },
): MockQueryBuilder {
  const qb: MockQueryBuilder = {
    delete: vi.fn(),
    where: vi.fn(),
    update: vi.fn(),
    set: vi.fn(),
    andWhere: vi.fn(),
    execute: vi.fn().mockResolvedValue(result),
  };
  qb.delete.mockReturnValue(qb);
  qb.where.mockReturnValue(qb);
  qb.update.mockReturnValue(qb);
  qb.set.mockReturnValue(qb);
  qb.andWhere.mockReturnValue(qb);
  return qb;
}

function createRepo() {
  return {
    findOne: vi.fn(),
    find: vi.fn().mockResolvedValue([]),
    insert: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
    create: vi.fn((value: unknown) => value),
    createQueryBuilder: vi.fn(),
  };
}

const registerSource = vi.fn();
const storage = {
  registerSource,
} as unknown as AuthenticationStorage;

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const expiresAt = new Date('2026-01-02T00:00:00.000Z');
const lastActiveAt = new Date('2026-01-01T12:00:00.000Z');

const fullRecord: SessionRecord = {
  id: 'session-1',
  userId: 'user-1',
  createdAt,
  expiresAt,
  lastActiveAt,
  mfa: 'verified',
  metadata: { device: 'laptop' },
};

const minimalRecord: SessionRecord = {
  id: 'session-2',
  userId: 'user-2',
  createdAt,
  expiresAt,
  lastActiveAt,
};

const fullRow = {
  id: 'session-1',
  userId: 'user-1',
  createdAt,
  expiresAt,
  lastActiveAt,
  mfa: 'verified',
  metadata: { device: 'laptop' },
};

const minimalRow = {
  id: 'session-2',
  userId: 'user-2',
  createdAt,
  expiresAt,
  lastActiveAt,
  mfa: null,
  metadata: null,
};

function createStore() {
  const repo = createRepo();
  const store = new TypeormSessionStore(
    repo as unknown as Repository<SessionEntity>,
    storage,
  );
  return { repo, store };
}

describe('TypeormSessionStore', () => {
  it('registers itself as the sessions source', () => {
    const { store } = createStore();
    expect(registerSource).toHaveBeenCalledWith({ sessions: store });
  });

  it('loads a full session and omits empty optional fields', async () => {
    const { repo, store } = createStore();
    repo.findOne
      .mockResolvedValueOnce(fullRow)
      .mockResolvedValueOnce(minimalRow);

    await expect(store.getSession('session-1')).resolves.toEqual(fullRecord);
    expect(repo.findOne).toHaveBeenNthCalledWith(1, {
      where: { id: 'session-1' },
    });

    await expect(store.getSession('session-2')).resolves.toEqual(minimalRecord);
  });

  it('returns undefined when a session is unknown', async () => {
    const { repo, store } = createStore();
    repo.findOne.mockResolvedValueOnce(undefined);

    await expect(store.getSession('missing')).resolves.toBeUndefined();
  });

  it('creates sessions after sweeping expired rows', async () => {
    const { repo, store } = createStore();
    const qb = createQueryBuilder();
    repo.createQueryBuilder.mockReturnValueOnce(qb);

    await store.createSession(fullRecord);

    expect(repo.createQueryBuilder).toHaveBeenCalledTimes(1);
    expect(qb.delete).toHaveBeenCalledTimes(1);
    expect(qb.where).toHaveBeenCalledWith('expiresAt <= :now', {
      now: fullRecord.createdAt,
    });
    expect(qb.execute).toHaveBeenCalledTimes(1);
    expect(repo.create).toHaveBeenCalledWith({
      id: 'session-1',
      userId: 'user-1',
      createdAt,
      expiresAt,
      lastActiveAt,
      mfa: 'verified',
      metadata: { device: 'laptop' },
    });
    expect(repo.insert).toHaveBeenCalledWith(fullRecord);
  });

  it('creates sessions with nullable optional fields', async () => {
    const { repo, store } = createStore();
    const qb = createQueryBuilder();
    repo.createQueryBuilder.mockReturnValueOnce(qb);

    await store.createSession(minimalRecord);

    expect(repo.create).toHaveBeenCalledWith({
      id: 'session-2',
      userId: 'user-2',
      createdAt,
      expiresAt,
      lastActiveAt,
      mfa: null,
      metadata: null,
    });
    expect(repo.insert).toHaveBeenCalledWith({
      ...minimalRecord,
      mfa: null,
      metadata: null,
    });
  });

  it('touches sessions with a forward-only conditional update', async () => {
    const { repo, store } = createStore();
    const qb = createQueryBuilder();
    repo.createQueryBuilder.mockReturnValueOnce(qb);

    await store.touchSession('session-1', lastActiveAt);

    expect(qb.update).toHaveBeenCalledWith(SessionEntity);
    expect(qb.set).toHaveBeenCalledWith({ lastActiveAt });
    expect(qb.where).toHaveBeenCalledWith('id = :id', { id: 'session-1' });
    expect(qb.andWhere).toHaveBeenCalledWith('lastActiveAt < :lastActiveAt', {
      lastActiveAt,
    });
    expect(qb.execute).toHaveBeenCalledTimes(1);
  });

  it('reports whether deleting a session affected a row', async () => {
    const { repo, store } = createStore();
    repo.delete
      .mockResolvedValueOnce({ affected: 1 })
      .mockResolvedValueOnce({ affected: 0 })
      .mockResolvedValueOnce({ affected: undefined })
      .mockResolvedValueOnce({});

    await expect(store.deleteSession('session-1')).resolves.toBe(true);
    await expect(store.deleteSession('session-2')).resolves.toBe(false);
    await expect(store.deleteSession('session-3')).resolves.toBe(false);
    await expect(store.deleteSession('session-4')).resolves.toBe(false);
    expect(repo.delete).toHaveBeenCalledWith({ id: 'session-1' });
  });

  it('lists user sessions and maps optional fields', async () => {
    const { repo, store } = createStore();
    repo.find.mockResolvedValueOnce([fullRow, minimalRow]);

    await expect(store.listUserSessions('user-1')).resolves.toEqual([
      fullRecord,
      minimalRecord,
    ]);
    expect(repo.find).toHaveBeenCalledWith({ where: { userId: 'user-1' } });
  });

  it('returns an empty array when a user has no sessions', async () => {
    const { repo, store } = createStore();
    repo.find.mockResolvedValueOnce([]);

    await expect(store.listUserSessions('user-1')).resolves.toEqual([]);
  });

  it('deletes all sessions for a user', async () => {
    const { repo, store } = createStore();

    await store.deleteUserSessions('user-1');

    expect(repo.delete).toHaveBeenCalledWith({ userId: 'user-1' });
  });
});
