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

export class TypeormHandoffStore implements HandoffStore {
  /** Store registration order. */
  static readonly orderValue = 80;

  constructor(
    @InjectRepository(HandoffEntity)
    private readonly repo: Repository<HandoffEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ handoffs: this });
  }

  async saveHandoff(record: HandoffRecord): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .delete()
      .where('expiresAt <= :now', { now: record.createdAt })
      .execute();
    await this.repo.insert({
      id: record.id,
      userId: record.userId,
      codeChallenge: record.codeChallenge,
      method: record.method ?? null,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
    });
  }

  async getHandoff(id: string): Promise<HandoffRecord | undefined> {
    const row = await this.repo.findOne({ where: { id } });
    return row ? this.toRecord(row) : undefined;
  }

  async consumeHandoff(id: string): Promise<HandoffRecord | undefined> {
    const rows: HandoffEntity[] = await this.repo.query(
      `DELETE FROM "auth_handoffs" WHERE "id" = $1 RETURNING *`,
      [id],
    );
    const row = rows[0];
    return row ? this.toRecord(row) : undefined;
  }

  private toRecord(row: HandoffEntity): HandoffRecord {
    return {
      id: row.id,
      userId: row.userId,
      codeChallenge: row.codeChallenge,
      ...(row.method ? { method: row.method } : {}),
      createdAt: new Date(row.createdAt),
      expiresAt: new Date(row.expiresAt),
    };
  }
}
