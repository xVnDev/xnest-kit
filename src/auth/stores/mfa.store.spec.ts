import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import type { AuthenticationStorage } from '@nestjs/authentication';

import { MfaEntity } from '../entities/mfa.entity.js';
import { MfaFailureEntity } from '../entities/mfa-failure.entity.js';
import { MfaRecoveryCodeEntity } from '../entities/mfa-recovery-code.entity.js';
import { TypeormMfaStore } from './mfa.store.js';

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

function createMfaRepo() {
  return {
    findOne: vi.fn(),
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
    query: vi.fn().mockResolvedValue(undefined),
    createQueryBuilder: vi.fn(),
    manager: {
      transaction: vi
        .fn()
        .mockImplementation(async (cb: (m: unknown) => Promise<void>) =>
          cb(undefined),
        ),
    },
  };
}

function createRepo() {
  return {
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
    count: vi.fn().mockResolvedValue(0),
    insert: vi.fn().mockResolvedValue(undefined),
    query: vi.fn().mockResolvedValue([]),
  };
}

const registerSource = vi.fn();
const storage = {
  registerSource,
} as unknown as AuthenticationStorage;

const fullRow = {
  userId: 'user-1',
  secret: 'secret-1',
  confirmed: true,
  pendingSecret: 'pending-secret-1',
  lastUsedStep: 42,
};

const minimalRow = {
  userId: 'user-2',
  secret: 'secret-2',
  confirmed: false,
  pendingSecret: null,
  lastUsedStep: null,
};

const undefinedStepRow = {
  userId: 'user-3',
  secret: 'secret-3',
  confirmed: false,
  pendingSecret: null,
  lastUsedStep: undefined,
};

function createStore() {
  const mfa = createMfaRepo();
  const codes = createRepo();
  const failures = createRepo();
  const store = new TypeormMfaStore(
    mfa as unknown as Repository<MfaEntity>,
    codes as unknown as Repository<MfaRecoveryCodeEntity>,
    failures as unknown as Repository<MfaFailureEntity>,
    storage,
  );
  return { mfa, codes, failures, store };
}

describe('TypeormMfaStore', () => {
  it('registers itself as the mfa source', () => {
    const { store } = createStore();
    expect(registerSource).toHaveBeenCalledWith({ mfa: store });
  });

  it('loads TOTP state with optional pending secret and last used step', async () => {
    const { mfa, store } = createStore();
    mfa.findOne.mockResolvedValueOnce(fullRow);

    await expect(store.getTotp('user-1')).resolves.toEqual({
      secret: 'secret-1',
      confirmed: true,
      pendingSecret: 'pending-secret-1',
      lastUsedStep: 42,
    });
    expect(mfa.findOne).toHaveBeenCalledWith({ where: { userId: 'user-1' } });
  });

  it('loads TOTP state omitting null or undefined optional fields', async () => {
    const { mfa, store } = createStore();
    mfa.findOne
      .mockResolvedValueOnce(minimalRow)
      .mockResolvedValueOnce(undefinedStepRow)
      .mockResolvedValueOnce(undefined);

    await expect(store.getTotp('user-2')).resolves.toEqual({
      secret: 'secret-2',
      confirmed: false,
    });
    await expect(store.getTotp('user-3')).resolves.toEqual({
      secret: 'secret-3',
      confirmed: false,
    });
    await expect(store.getTotp('missing')).resolves.toBeUndefined();
  });

  it('disables TOTP by deleting the user row', async () => {
    const { mfa, store } = createStore();

    await store.saveTotp('user-1', null);

    expect(mfa.delete).toHaveBeenCalledWith({ userId: 'user-1' });
    expect(mfa.query).not.toHaveBeenCalled();
  });

  it('saves TOTP state with pending secret and last used step', async () => {
    const { mfa, store } = createStore();

    await store.saveTotp('user-1', {
      secret: 'secret-1',
      confirmed: true,
      pendingSecret: 'pending-secret-1',
      lastUsedStep: 42,
    });

    expect(mfa.query).toHaveBeenCalledWith(
      expect.stringContaining('ON CONFLICT ("userId") DO UPDATE'),
      ['user-1', 'secret-1', true, 'pending-secret-1', 42],
    );
  });

  it('saves TOTP state with null optional parameters', async () => {
    const { mfa, store } = createStore();

    await store.saveTotp('user-2', {
      secret: 'secret-2',
      confirmed: false,
    });

    expect(mfa.query).toHaveBeenCalledWith(
      expect.stringContaining('GREATEST("auth_mfa"."lastUsedStep"'),
      ['user-2', 'secret-2', false, null, null],
    );
  });

  it('claims a TOTP step and reports whether the row advanced', async () => {
    const { mfa, store } = createStore();
    const qb = createQueryBuilder({ affected: 1 });
    mfa.createQueryBuilder.mockReturnValueOnce(qb);

    await expect(store.claimTotpStep('user-1', 5)).resolves.toBe(true);

    expect(qb.update).toHaveBeenCalledWith(MfaEntity);
    expect(qb.set).toHaveBeenCalledWith({ lastUsedStep: 5 });
    expect(qb.where).toHaveBeenCalledWith('"userId" = :userId', {
      userId: 'user-1',
    });
    expect(qb.andWhere).toHaveBeenCalledWith(
      '("lastUsedStep" IS NULL OR "lastUsedStep" < :step)',
      { step: 5 },
    );
    expect(qb.execute).toHaveBeenCalledTimes(1);
  });

  it('reports false when a TOTP step is already claimed', async () => {
    const { mfa, store } = createStore();
    mfa.createQueryBuilder
      .mockReturnValueOnce(createQueryBuilder({ affected: 0 }))
      .mockReturnValueOnce(createQueryBuilder({ affected: undefined }));

    await expect(store.claimTotpStep('user-1', 5)).resolves.toBe(false);
    await expect(store.claimTotpStep('user-1', 5)).resolves.toBe(false);
  });

  it('replaces recovery codes in a transaction when hashes are given', async () => {
    const { mfa, store } = createStore();
    const manager = {
      delete: vi.fn().mockResolvedValue({ affected: 1 }),
      insert: vi.fn().mockResolvedValue(undefined),
    };
    mfa.manager.transaction.mockImplementationOnce(
      async (cb: (m: typeof manager) => Promise<void>) => cb(manager),
    );

    await store.saveRecoveryCodes('user-1', ['hash-1', 'hash-2']);

    expect(mfa.manager.transaction).toHaveBeenCalledTimes(1);
    expect(manager.delete).toHaveBeenCalledWith(MfaRecoveryCodeEntity, {
      userId: 'user-1',
    });
    expect(manager.insert).toHaveBeenCalledWith(MfaRecoveryCodeEntity, [
      { hash: 'hash-1', userId: 'user-1' },
      { hash: 'hash-2', userId: 'user-1' },
    ]);
  });

  it('clears recovery codes without inserting when the list is empty', async () => {
    const { mfa, store } = createStore();
    const manager = {
      delete: vi.fn().mockResolvedValue({ affected: 1 }),
      insert: vi.fn().mockResolvedValue(undefined),
    };
    mfa.manager.transaction.mockImplementationOnce(
      async (cb: (m: typeof manager) => Promise<void>) => cb(manager),
    );

    await store.saveRecoveryCodes('user-1', []);

    expect(manager.delete).toHaveBeenCalledWith(MfaRecoveryCodeEntity, {
      userId: 'user-1',
    });
    expect(manager.insert).not.toHaveBeenCalled();
  });

  it('consumes a recovery code only when a row is affected', async () => {
    const { codes, store } = createStore();
    codes.delete
      .mockResolvedValueOnce({ affected: 1 })
      .mockResolvedValueOnce({ affected: 0 })
      .mockResolvedValueOnce({ affected: undefined })
      .mockResolvedValueOnce({});

    await expect(store.consumeRecoveryCode('user-1', 'hash-1')).resolves.toBe(
      true,
    );
    await expect(store.consumeRecoveryCode('user-1', 'hash-1')).resolves.toBe(
      false,
    );
    await expect(store.consumeRecoveryCode('user-1', 'hash-1')).resolves.toBe(
      false,
    );
    await expect(store.consumeRecoveryCode('user-1', 'hash-1')).resolves.toBe(
      false,
    );
    expect(codes.delete).toHaveBeenCalledWith({
      userId: 'user-1',
      hash: 'hash-1',
    });
  });

  it('counts available recovery codes', async () => {
    const { codes, store } = createStore();
    codes.count.mockResolvedValueOnce(4);

    await expect(store.countRecoveryCodes('user-1')).resolves.toBe(4);
    expect(codes.count).toHaveBeenCalledWith({ where: { userId: 'user-1' } });
  });

  it('records failures then counts those inside the window', async () => {
    const { failures, store } = createStore();
    failures.query.mockResolvedValueOnce([{ count: 3 }]);

    await expect(
      store.recordMfaFailure('user-1', 60_000, 100_000),
    ).resolves.toBe(3);

    expect(failures.insert).toHaveBeenCalledWith({
      userId: 'user-1',
      at: '100000',
    });
    expect(failures.query).toHaveBeenCalledWith(
      `SELECT COUNT(*)::int AS "count" FROM "auth_mfa_failures" WHERE "userId" = $1 AND "at" > $2`,
      ['user-1', '40000'],
    );
  });

  it('returns zero when failure queries yield no matching rows', async () => {
    const { failures, store } = createStore();
    failures.query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([{ count: 0 }]);

    await expect(
      store.recordMfaFailure('user-1', 60_000, 100_000),
    ).resolves.toBe(0);
    await expect(
      store.countMfaFailures('user-1', 60_000, 100_000),
    ).resolves.toBe(0);
    await expect(
      store.countMfaFailures('user-1', 60_000, 100_000),
    ).resolves.toBe(0);
  });

  it('counts failures within the window without recording one', async () => {
    const { failures, store } = createStore();
    failures.query.mockResolvedValueOnce([{ count: '2' }]);

    await expect(
      store.countMfaFailures('user-1', 30_000, 90_000),
    ).resolves.toBe(2);

    expect(failures.insert).not.toHaveBeenCalled();
    expect(failures.query).toHaveBeenCalledWith(
      `SELECT COUNT(*)::int AS "count" FROM "auth_mfa_failures" WHERE "userId" = $1 AND "at" > $2`,
      ['user-1', '60000'],
    );
  });

  it('clears all failures for a user', async () => {
    const { failures, store } = createStore();

    await store.clearMfaFailures('user-1');

    expect(failures.delete).toHaveBeenCalledWith({ userId: 'user-1' });
  });
});
