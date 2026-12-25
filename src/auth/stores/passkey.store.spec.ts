import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import type {
  AuthenticationStorage,
  PasskeyChallengeRecord,
  PasskeyRecord,
} from '@nestjs/authentication';

import { PasskeyChallengeEntity } from '../entities/passkey-challenge.entity.js';
import { PasskeyEntity } from '../entities/passkey.entity.js';
import { TypeormPasskeyStore } from './passkey.store.js';

type MockQueryBuilder = {
  update: ReturnType<typeof vi.fn>;
  set: ReturnType<typeof vi.fn>;
  where: ReturnType<typeof vi.fn>;
  andWhere: ReturnType<typeof vi.fn>;
  execute: ReturnType<typeof vi.fn>;
};

function createQueryBuilder(
  result: { affected?: number | null | undefined } = { affected: 1 },
): MockQueryBuilder {
  const qb: MockQueryBuilder = {
    update: vi.fn(),
    set: vi.fn(),
    where: vi.fn(),
    andWhere: vi.fn(),
    execute: vi.fn().mockResolvedValue(result),
  };
  qb.update.mockReturnValue(qb);
  qb.set.mockReturnValue(qb);
  qb.where.mockReturnValue(qb);
  qb.andWhere.mockReturnValue(qb);
  return qb;
}

function createChallengeRepo() {
  return {
    insert: vi.fn().mockResolvedValue(undefined),
    query: vi.fn().mockResolvedValue([]),
    createQueryBuilder: vi.fn(),
  };
}

function createPasskeyRepo() {
  return {
    insert: vi.fn().mockResolvedValue(undefined),
    findOne: vi.fn(),
    find: vi.fn().mockResolvedValue([]),
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
    createQueryBuilder: vi.fn(),
  };
}

const registerSource = vi.fn();
const storage = {
  registerSource,
} as unknown as AuthenticationStorage;

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const expiresAt = new Date('2026-01-02T00:00:00.000Z');
const lastUsedAt = new Date('2026-01-01T12:00:00.000Z');

const fullChallenge: PasskeyChallengeRecord = {
  id: 'challenge-1',
  type: 'registration',
  userId: 'user-1',
  userHandle: 'handle-1',
  createdAt,
  expiresAt,
};

const minimalChallenge: PasskeyChallengeRecord = {
  id: 'challenge-2',
  type: 'authentication',
  createdAt,
  expiresAt,
};

const fullPasskey: PasskeyRecord = {
  id: 'passkey-1',
  userId: 'user-1',
  userHandle: 'handle-1',
  publicKey: 'public-key-1',
  algorithm: 'ES256',
  counter: 7,
  transports: ['internal', 'hybrid'],
  createdAt,
  lastUsedAt,
};

const minimalPasskey: PasskeyRecord = {
  id: 'passkey-2',
  userId: 'user-2',
  userHandle: 'handle-2',
  publicKey: 'public-key-2',
  algorithm: 'RS256',
  counter: 0,
  createdAt,
};

function createStore() {
  const passkeys = createPasskeyRepo();
  const challenges = createChallengeRepo();
  const store = new TypeormPasskeyStore(
    passkeys as unknown as Repository<PasskeyEntity>,
    challenges as unknown as Repository<PasskeyChallengeEntity>,
    storage,
  );
  return { passkeys, challenges, store };
}

describe('TypeormPasskeyStore', () => {
  it('registers itself as the passkeys source', () => {
    const { store } = createStore();
    expect(registerSource).toHaveBeenCalledWith({ passkeys: store });
  });

  it('saves a challenge with user fields', async () => {
    const { challenges, store } = createStore();
    const qb = {
      delete: vi.fn(),
      where: vi.fn(),
      execute: vi.fn().mockResolvedValue({ affected: 0 }),
    };
    qb.delete.mockReturnValue(qb);
    qb.where.mockReturnValue(qb);
    challenges.createQueryBuilder.mockReturnValueOnce(qb);

    await store.savePasskeyChallenge(fullChallenge);

    expect(qb.delete).toHaveBeenCalledTimes(1);
    expect(qb.where).toHaveBeenCalledWith('expiresAt <= :now', {
      now: createdAt,
    });
    expect(qb.execute).toHaveBeenCalledTimes(1);
    expect(challenges.insert).toHaveBeenCalledWith({
      id: 'challenge-1',
      type: 'registration',
      userId: 'user-1',
      userHandle: 'handle-1',
      createdAt,
      expiresAt,
    });
  });

  it('saves a challenge with null user fields', async () => {
    const { challenges, store } = createStore();
    const qb = {
      delete: vi.fn(),
      where: vi.fn(),
      execute: vi.fn().mockResolvedValue({ affected: 0 }),
    };
    qb.delete.mockReturnValue(qb);
    qb.where.mockReturnValue(qb);
    challenges.createQueryBuilder.mockReturnValueOnce(qb);

    await store.savePasskeyChallenge(minimalChallenge);

    expect(challenges.insert).toHaveBeenCalledWith({
      id: 'challenge-2',
      type: 'authentication',
      userId: null,
      userHandle: null,
      createdAt,
      expiresAt,
    });
  });

  it('consumes challenges and maps optional user fields', async () => {
    const { challenges, store } = createStore();
    challenges.query
      .mockResolvedValueOnce([
        {
          id: 'challenge-1',
          type: 'registration',
          userId: 'user-1',
          userHandle: 'handle-1',
          createdAt,
          expiresAt,
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'challenge-2',
          type: 'authentication',
          userId: null,
          userHandle: null,
          createdAt,
          expiresAt,
        },
      ])
      .mockResolvedValueOnce([]);

    await expect(store.consumePasskeyChallenge('challenge-1')).resolves.toEqual(
      fullChallenge,
    );
    expect(challenges.query).toHaveBeenNthCalledWith(
      1,
      `DELETE FROM "auth_passkey_challenges" WHERE "id" = $1 RETURNING *`,
      ['challenge-1'],
    );
    await expect(store.consumePasskeyChallenge('challenge-2')).resolves.toEqual(
      minimalChallenge,
    );
    await expect(
      store.consumePasskeyChallenge('missing'),
    ).resolves.toBeUndefined();
  });

  it('saves a full passkey and a minimal one with nullable fields', async () => {
    const { passkeys, store } = createStore();

    await store.savePasskey(fullPasskey);
    await store.savePasskey(minimalPasskey);

    expect(passkeys.insert).toHaveBeenNthCalledWith(1, {
      id: 'passkey-1',
      userId: 'user-1',
      userHandle: 'handle-1',
      publicKey: 'public-key-1',
      algorithm: 'ES256',
      counter: 7,
      transports: ['internal', 'hybrid'],
      createdAt,
      lastUsedAt,
    });
    expect(passkeys.insert).toHaveBeenNthCalledWith(2, {
      id: 'passkey-2',
      userId: 'user-2',
      userHandle: 'handle-2',
      publicKey: 'public-key-2',
      algorithm: 'RS256',
      counter: 0,
      transports: null,
      createdAt,
      lastUsedAt: null,
    });
  });

  it('loads passkeys with optional transports and last used timestamp', async () => {
    const { passkeys, store } = createStore();
    passkeys.findOne
      .mockResolvedValueOnce({
        id: 'passkey-1',
        userId: 'user-1',
        userHandle: 'handle-1',
        publicKey: 'public-key-1',
        algorithm: 'ES256',
        counter: '7',
        transports: ['internal', 'hybrid'],
        createdAt,
        lastUsedAt,
      })
      .mockResolvedValueOnce({
        id: 'passkey-2',
        userId: 'user-2',
        userHandle: 'handle-2',
        publicKey: 'public-key-2',
        algorithm: 'RS256',
        counter: 0,
        transports: null,
        createdAt,
        lastUsedAt: null,
      })
      .mockResolvedValueOnce(undefined);

    await expect(store.getPasskey('passkey-1')).resolves.toEqual(fullPasskey);
    expect(passkeys.findOne).toHaveBeenNthCalledWith(1, {
      where: { id: 'passkey-1' },
    });
    await expect(store.getPasskey('passkey-2')).resolves.toEqual(
      minimalPasskey,
    );
    await expect(store.getPasskey('missing')).resolves.toBeUndefined();
  });

  it('lists a user passkeys oldest first', async () => {
    const { passkeys, store } = createStore();
    passkeys.find.mockResolvedValueOnce([
      {
        id: 'passkey-1',
        userId: 'user-1',
        userHandle: 'handle-1',
        publicKey: 'public-key-1',
        algorithm: 'ES256',
        counter: 7,
        transports: ['internal'],
        createdAt,
        lastUsedAt,
      },
      {
        id: 'passkey-2',
        userId: 'user-1',
        userHandle: 'handle-1',
        publicKey: 'public-key-2',
        algorithm: 'RS256',
        counter: 0,
        transports: null,
        createdAt,
        lastUsedAt: null,
      },
    ]);

    await expect(store.listUserPasskeys('user-1')).resolves.toEqual([
      { ...fullPasskey, transports: ['internal'] },
      {
        ...minimalPasskey,
        userId: 'user-1',
        userHandle: 'handle-1',
      },
    ]);
    expect(passkeys.find).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      order: { createdAt: 'ASC' },
    });
  });

  it('returns an empty array when a user has no passkeys', async () => {
    const { passkeys, store } = createStore();
    passkeys.find.mockResolvedValueOnce([]);

    await expect(store.listUserPasskeys('user-2')).resolves.toEqual([]);
  });

  it('touches a passkey counter and requires an affected row', async () => {
    const { passkeys, store } = createStore();
    const qb = createQueryBuilder({ affected: 1 });
    const untouchedQb = createQueryBuilder({ affected: 0 });
    const undefinedQb = createQueryBuilder({ affected: undefined });
    passkeys.createQueryBuilder
      .mockReturnValueOnce(qb)
      .mockReturnValueOnce(untouchedQb)
      .mockReturnValueOnce(undefinedQb);

    await expect(store.touchPasskey('passkey-1', 8, lastUsedAt)).resolves.toBe(
      true,
    );
    expect(qb.update).toHaveBeenCalledWith(PasskeyEntity);
    expect(qb.set).toHaveBeenCalledWith({ counter: 8, lastUsedAt });
    expect(qb.where).toHaveBeenCalledWith('id = :id', { id: 'passkey-1' });
    expect(qb.andWhere).toHaveBeenCalledWith(
      '(counter < :counter OR (counter = 0 AND :counter = 0))',
      { counter: 8 },
    );
    expect(qb.execute).toHaveBeenCalledTimes(1);

    await expect(store.touchPasskey('passkey-1', 8, lastUsedAt)).resolves.toBe(
      false,
    );
    await expect(store.touchPasskey('passkey-1', 8, lastUsedAt)).resolves.toBe(
      false,
    );
  });

  it('deletes an owned passkey and reports whether one was removed', async () => {
    const { passkeys, store } = createStore();
    passkeys.delete
      .mockResolvedValueOnce({ affected: 1 })
      .mockResolvedValueOnce({ affected: 0 })
      .mockResolvedValueOnce({ affected: undefined })
      .mockResolvedValueOnce({});

    await expect(store.deletePasskey('passkey-1', 'user-1')).resolves.toBe(
      true,
    );
    await expect(store.deletePasskey('passkey-1', 'user-1')).resolves.toBe(
      false,
    );
    await expect(store.deletePasskey('passkey-1', 'user-1')).resolves.toBe(
      false,
    );
    await expect(store.deletePasskey('passkey-1', 'user-1')).resolves.toBe(
      false,
    );
    expect(passkeys.delete).toHaveBeenCalledWith({
      id: 'passkey-1',
      userId: 'user-1',
    });
  });
});
