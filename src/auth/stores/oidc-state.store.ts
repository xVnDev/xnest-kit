/**
 * TypeORM implementation of the NestJS `OidcStateStore` contract.
 *
 * Each OIDC login is stored in `auth_oidc_states` under its `state` value, with
 * the PKCE verifier, nonce and optional link target. `consumeOidcState()` deletes
 * the row in a single `DELETE ... RETURNING` statement, so a callback can only
 * complete a login once.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { type AuthenticationStorage, type OidcStateStore, type OidcTransaction } from '@nestjs/authentication';

import { OidcStateEntity } from '../entities/oidc-state.entity.js';

/**
 * OIDC transaction store backed by `OidcStateEntity` rows.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
export class TypeormOidcStateStore implements OidcStateStore {
  /** Store registration order: after magic-link codes, before handoffs. */
  static readonly orderValue = 70;

  /**
   * Creates the store and registers it as the `oidcStates` source.
   *
   * @param repo - Repository for persisted OIDC transactions.
   * @param storage - Authentication storage registry for this source.
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  constructor(
    @InjectRepository(OidcStateEntity)
    private readonly repo: Repository<OidcStateEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ oidcStates: this });
  }

  /**
   * Saves an OIDC transaction after sweeping expired states.
   *
   * A `link` flow records its signed-in user and session id; the callback
   * re-checks that session before linking the provider identity.
   *
   * @param transaction - State, PKCE verifier, nonce and optional link target.
   * @returns A promise that resolves when the row is stored.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  async saveOidcState(transaction: OidcTransaction): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .delete()
      .where('expiresAt <= :now', { now: transaction.createdAt })
      .execute();
    await this.repo.insert({
      state: transaction.state,
      provider: transaction.provider,
      codeVerifier: transaction.codeVerifier,
      nonce: transaction.nonce ?? null,
      redirectTo: transaction.redirectTo ?? null,
      linkToUserId: transaction.link?.userId ?? null,
      metadata: transaction.link?.sessionId ? { linkSessionId: transaction.link.sessionId } : null,
      createdAt: transaction.createdAt,
      expiresAt: transaction.expiresAt,
    });
  }

  /**
   * Spends an OIDC transaction with one conditional delete.
   *
   * @param state - State value matched against the browser's transaction cookie.
   * @returns The transaction, or `undefined` when it is unknown or already used.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  async consumeOidcState(state: string): Promise<OidcTransaction | undefined> {
    const rows: OidcStateEntity[] = await this.repo.query(
      `DELETE FROM "auth_oidc_states" WHERE "state" = $1 RETURNING *`,
      [state],
    );
    const row = rows[0];
    if (!row) return undefined;
    const tx: OidcTransaction = {
      state: row.state,
      provider: row.provider,
      codeVerifier: row.codeVerifier,
      ...(row.nonce ? { nonce: row.nonce } : {}),
      ...(row.redirectTo ? { redirectTo: row.redirectTo } : {}),
      createdAt: new Date(row.createdAt),
      expiresAt: new Date(row.expiresAt),
    };
    if (row.linkToUserId) {
      const meta = (row.metadata ?? {}) as { linkSessionId?: string };
      tx.link = { userId: row.linkToUserId, sessionId: meta.linkSessionId ?? '' };
    }
    return tx;
  }
}
