import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import type {
  AuthenticationStorage,
  EmailTokenRecord,
} from '@nestjs/authentication';

import { EmailTokenEntity } from '../entities/email-token.entity.js';
import { TypeormEmailTokenStore } from './email-token.store.js';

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
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
    query: vi.fn().mockResolvedValue([]),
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

const fullRecord: EmailTokenRecord = {
  id: 'token-1',
  purpose: 'email-verification',
  userId: 'user-1',
  email: 'user@example.com',
  fingerprint: 'fingerprint-1',
  createdAt,
  expiresAt,
};

const minimalRecord: EmailTokenRecord = {
  id: 'token-2',
  purpose: 'password-reset',
  userId: 'user-2',
  email: 'other@example.com',
  createdAt,
  expiresAt,
};

const fullRow = {
  id: 'token-1',
  purpose: 'email-verification',
  userId: 'user-1',
  email: 'user@example.com',
  fingerprint: 'fingerprint-1',
  createdAt,
  expiresAt,
};

const minimalRow = {
  id: 'token-2',
  purpose: 'password-reset',
  userId: 'user-2',
  email: 'other@example.com',
  fingerprint: null,
  createdAt,
  expiresAt,
};

function createStore() {
  const repo = createRepo();
  const store = new TypeormEmailTokenStore(
    repo as unknown as Repository<EmailTokenEntity>,
    storage,
  );
  return { repo, store };
}

describe('TypeormEmailTokenStore', () => {
  it('registers itself as the emailTokens source', () => {
    const { store } = createStore();
    expect(registerSource).toHaveBeenCalledWith({
      emailTokens: store,
    });
  });

  it('saves an email token after sweeping expired rows', async () => {
    const { repo, store } = createStore();
    const qb = createQueryBuilder();
    repo.createQueryBuilder.mockReturnValueOnce(qb);

    await store.saveEmailToken(fullRecord);

    expect(qb.delete).toHaveBeenCalledTimes(1);
    expect(qb.where).toHaveBeenCalledWith('expiresAt <= :now', {
      now: createdAt,
    });
    expect(qb.execute).toHaveBeenCalledTimes(1);
    expect(repo.create).toHaveBeenCalledWith({
      id: 'token-1',
      purpose: 'email-verification',
      userId: 'user-1',
      email: 'user@example.com',
      fingerprint: 'fingerprint-1',
      createdAt,
      expiresAt,
    });
    expect(repo.insert).toHaveBeenCalledWith(fullRecord);
  });

  it('saves an email token with a null fingerprint when omitted', async () => {
    const { repo, store } = createStore();
    repo.createQueryBuilder.mockReturnValueOnce(createQueryBuilder());

    await store.saveEmailToken(minimalRecord);

    expect(repo.create).toHaveBeenCalledWith({
      id: 'token-2',
      purpose: 'password-reset',
      userId: 'user-2',
      email: 'other@example.com',
      fingerprint: null,
      createdAt,
      expiresAt,
    });
    expect(repo.insert).toHaveBeenCalledWith({
      ...minimalRecord,
      fingerprint: null,
    });
  });

  it('atomically consumes a token for its purpose', async () => {
    const { repo, store } = createStore();
    repo.query
      .mockResolvedValueOnce([fullRow])
      .mockResolvedValueOnce([minimalRow]);

    await expect(
      store.consumeEmailToken('token-1', 'email-verification'),
    ).resolves.toEqual(fullRecord);
    expect(repo.query).toHaveBeenNthCalledWith(
      1,
      `DELETE FROM "auth_email_tokens" WHERE "id" = $1 AND "purpose" = $2 RETURNING *`,
      ['token-1', 'email-verification'],
    );
    await expect(
      store.consumeEmailToken('token-2', 'password-reset'),
    ).resolves.toEqual(minimalRecord);
  });

  it('returns undefined when no matching token exists', async () => {
    const { repo, store } = createStore();
    repo.query.mockResolvedValueOnce([]);

    await expect(
      store.consumeEmailToken('missing', 'password-reset'),
    ).resolves.toBeUndefined();
  });

  it('deletes a user purpose batch', async () => {
    const { repo, store } = createStore();

    await store.deleteUserEmailTokens('user-1', 'password-reset');

    expect(repo.delete).toHaveBeenCalledWith({
      userId: 'user-1',
      purpose: 'password-reset',
    });
  });
});
