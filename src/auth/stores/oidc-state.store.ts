import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import {
  AuthenticationStorage,
  type EmailTokenPurpose,
  type EmailTokenRecord,
  type EmailTokenStore,
  type HandoffRecord,
  type HandoffStore,
  type MagicLinkCodeRecord,
  type MagicLinkCodeStore,
  type MagicLinkRecord,
  type MagicLinkStore,
  type MfaStore,
  type OidcStateStore,
  type OidcTransaction,
  type PasskeyChallengeRecord,
  type PasskeyRecord,
  type PasskeyStore,
  type RefreshTokenRecord,
  type RefreshTokenStore,
  type SessionRecord,
  type SessionStore,
  type TotpRecord,
} from '@nestjs/authentication';

import { EmailTokenEntity } from '../entities/email-token.entity.js';
import { HandoffEntity } from '../entities/handoff.entity.js';
import { MagicLinkCodeEntity } from '../entities/magic-link-code.entity.js';
import { MagicLinkEntity } from '../entities/magic-link.entity.js';
import { MfaEntity } from '../entities/mfa.entity.js';
import { MfaFailureEntity } from '../entities/mfa-failure.entity.js';
import { MfaRecoveryCodeEntity } from '../entities/mfa-recovery-code.entity.js';
import { OidcStateEntity } from '../entities/oidc-state.entity.js';
import { PasskeyChallengeEntity } from '../entities/passkey-challenge.entity.js';
import { PasskeyEntity } from '../entities/passkey.entity.js';
import { RefreshTokenEntity } from '../entities/refresh-token.entity.js';
import { RefreshTokenFamilyEntity } from '../entities/refresh-token-family.entity.js';
import { SessionEntity } from '../entities/session.entity.js';

export class TypeormOidcStateStore implements OidcStateStore {
  /** Store registration order. */
  static readonly orderValue = 70;

  constructor(
    @InjectRepository(OidcStateEntity)
    private readonly repo: Repository<OidcStateEntity>,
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
