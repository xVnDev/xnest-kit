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

export class TypeormEmailTokenStore implements EmailTokenStore {
  /** Store registration order. */
  static readonly orderValue = 30;

  constructor(
    @InjectRepository(EmailTokenEntity)
    private readonly repo: Repository<EmailTokenEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ emailTokens: this });
  }

  async saveEmailToken(record: EmailTokenRecord): Promise<void> {
    // Bound store + allow re-save of consumed record (plain insert).
    await this.repo
      .createQueryBuilder()
      .delete()
      .where('expiresAt <= :now', { now: record.createdAt })
      .execute();
    await this.repo.insert(this.toEntity(record));
  }

  async consumeEmailToken(
    id: string,
    purpose: EmailTokenPurpose,
  ): Promise<EmailTokenRecord | undefined> {
    // Atomic get-and-delete.
    const rows: EmailTokenEntity[] = await this.repo.query(
      `DELETE FROM "auth_email_tokens" WHERE "id" = $1 AND "purpose" = $2 RETURNING *`,
      [id, purpose],
    );
    const row = rows[0];
    return row ? this.toRecord(row) : undefined;
  }

  async deleteUserEmailTokens(userId: string, purpose: EmailTokenPurpose): Promise<void> {
    await this.repo.delete({ userId, purpose });
  }

  private toRecord(row: EmailTokenEntity): EmailTokenRecord {
    return {
      id: row.id,
      purpose: row.purpose,
      userId: row.userId,
      email: row.email,
      ...(row.fingerprint ? { fingerprint: row.fingerprint } : {}),
      createdAt: new Date(row.createdAt),
      expiresAt: new Date(row.expiresAt),
    };
  }

  private toEntity(record: EmailTokenRecord): EmailTokenEntity {
    return this.repo.create({
      id: record.id,
      purpose: record.purpose,
      userId: record.userId,
      email: record.email,
      fingerprint: record.fingerprint ?? null,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
    });
  }
}
