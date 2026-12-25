import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import type {
  AuthenticationStorage,
  OidcTransaction,
} from '@nestjs/authentication';

import { OidcStateEntity } from '../entities/oidc-state.entity.js';
import { TypeormOidcStateStore } from './oidc-state.store.js';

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

const fullTransaction: OidcTransaction = {
  state: 'state-1',
  provider: 'google',
  codeVerifier: 'verifier-1',
  nonce: 'nonce-1',
  redirectTo: '/dashboard',
  link: { userId: 'user-1', sessionId: 'session-1' },
  createdAt,
  expiresAt,
};

const minimalTransaction: OidcTransaction = {
  state: 'state-2',
  provider: 'github',
  codeVerifier: 'verifier-2',
  createdAt,
  expiresAt,
};

const linkWithoutSession: OidcTransaction = {
  state: 'state-3',
  provider: 'github',
  codeVerifier: 'verifier-3',
  link: { userId: 'user-2', sessionId: '' },
  createdAt,
  expiresAt,
};

function createStore() {
  const repo = createRepo();
  const store = new TypeormOidcStateStore(
    repo as unknown as Repository<OidcStateEntity>,
    storage,
  );
  return { repo, store };
}

describe('TypeormOidcStateStore', () => {
  it('registers itself as the oidcStates source', () => {
    const { store } = createStore();
    expect(registerSource).toHaveBeenCalledWith({
      oidcStates: store,
    });
  });

  it('saves a full OIDC transaction including link metadata', async () => {
    const { repo, store } = createStore();
    const qb = createQueryBuilder();
    repo.createQueryBuilder.mockReturnValueOnce(qb);

    await store.saveOidcState(fullTransaction);

    expect(qb.delete).toHaveBeenCalledTimes(1);
    expect(qb.where).toHaveBeenCalledWith('expiresAt <= :now', {
      now: createdAt,
    });
    expect(qb.execute).toHaveBeenCalledTimes(1);
    expect(repo.insert).toHaveBeenCalledWith({
      state: 'state-1',
      provider: 'google',
      codeVerifier: 'verifier-1',
      nonce: 'nonce-1',
      redirectTo: '/dashboard',
      linkToUserId: 'user-1',
      metadata: { linkSessionId: 'session-1' },
      createdAt,
      expiresAt,
    });
  });

  it('saves a minimal OIDC transaction with null optional fields', async () => {
    const { repo, store } = createStore();
    repo.createQueryBuilder.mockReturnValueOnce(createQueryBuilder());

    await store.saveOidcState(minimalTransaction);

    expect(repo.insert).toHaveBeenCalledWith({
      state: 'state-2',
      provider: 'github',
      codeVerifier: 'verifier-2',
      nonce: null,
      redirectTo: null,
      linkToUserId: null,
      metadata: null,
      createdAt,
      expiresAt,
    });
  });

  it('omits link metadata when the link has no session id', async () => {
    const { repo, store } = createStore();
    repo.createQueryBuilder.mockReturnValueOnce(createQueryBuilder());

    await store.saveOidcState(linkWithoutSession);

    expect(repo.insert).toHaveBeenCalledWith({
      state: 'state-3',
      provider: 'github',
      codeVerifier: 'verifier-3',
      nonce: null,
      redirectTo: null,
      linkToUserId: 'user-2',
      metadata: null,
      createdAt,
      expiresAt,
    });
  });

  it('consumes a full OIDC transaction with link data', async () => {
    const { repo, store } = createStore();
    repo.query.mockResolvedValueOnce([
      {
        state: 'state-1',
        provider: 'google',
        codeVerifier: 'verifier-1',
        nonce: 'nonce-1',
        redirectTo: '/dashboard',
        linkToUserId: 'user-1',
        metadata: { linkSessionId: 'session-1' },
        createdAt,
        expiresAt,
      },
    ]);

    await expect(store.consumeOidcState('state-1')).resolves.toEqual(
      fullTransaction,
    );
    expect(repo.query).toHaveBeenCalledWith(
      `DELETE FROM "auth_oidc_states" WHERE "state" = $1 RETURNING *`,
      ['state-1'],
    );
  });

  it('consumes a transaction whose link metadata is missing', async () => {
    const { repo, store } = createStore();
    repo.query.mockResolvedValueOnce([
      {
        state: 'state-3',
        provider: 'github',
        codeVerifier: 'verifier-3',
        nonce: null,
        redirectTo: null,
        linkToUserId: 'user-2',
        metadata: null,
        createdAt,
        expiresAt,
      },
    ]);

    await expect(store.consumeOidcState('state-3')).resolves.toEqual({
      state: 'state-3',
      provider: 'github',
      codeVerifier: 'verifier-3',
      link: { userId: 'user-2', sessionId: '' },
      createdAt,
      expiresAt,
    });
  });

  it('consumes a minimal transaction without optional fields', async () => {
    const { repo, store } = createStore();
    repo.query
      .mockResolvedValueOnce([
        {
          state: 'state-2',
          provider: 'github',
          codeVerifier: 'verifier-2',
          nonce: null,
          redirectTo: null,
          linkToUserId: null,
          metadata: null,
          createdAt,
          expiresAt,
        },
      ])
      .mockResolvedValueOnce([]);

    await expect(store.consumeOidcState('state-2')).resolves.toEqual(
      minimalTransaction,
    );
    await expect(store.consumeOidcState('missing')).resolves.toBeUndefined();
  });
});
