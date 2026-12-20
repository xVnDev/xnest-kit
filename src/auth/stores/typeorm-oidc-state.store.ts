import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticationStorage, type OidcStateStore, type OidcTransaction } from '@nestjs/authentication';

import { AuthOidcStateEntity } from '../entities/auth-oidc-state.entity.js';

@Injectable()
export class TypeormOidcStateStore implements OidcStateStore {
  constructor(
    @InjectRepository(AuthOidcStateEntity)
    private readonly repo: Repository<AuthOidcStateEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ oidcStates: this });
  }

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
      // store session id in metadata if needed by handler; keep minimal
      metadata: transaction.link?.sessionId ? { linkSessionId: transaction.link.sessionId } : null,
      createdAt: transaction.createdAt,
      expiresAt: transaction.expiresAt,
    });
  }

  async consumeOidcState(state: string): Promise<OidcTransaction | undefined> {
    const rows: AuthOidcStateEntity[] = await this.repo.query(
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
