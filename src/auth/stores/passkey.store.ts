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

export class TypeormPasskeyStore implements PasskeyStore {
  /** Store registration order. */
  static readonly orderValue = 90;

  constructor(
    @InjectRepository(PasskeyEntity)
    private readonly passkeys: Repository<PasskeyEntity>,
    @InjectRepository(PasskeyChallengeEntity)
    private readonly challenges: Repository<PasskeyChallengeEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ passkeys: this });
  }

  async savePasskeyChallenge(record: PasskeyChallengeRecord): Promise<void> {
    await this.challenges
      .createQueryBuilder()
      .delete()
      .where('expiresAt <= :now', { now: record.createdAt })
      .execute();
    await this.challenges.insert({
      id: record.id,
      type: record.type,
      userId: record.userId ?? null,
      userHandle: record.userHandle ?? null,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
    });
  }

  async consumePasskeyChallenge(id: string): Promise<PasskeyChallengeRecord | undefined> {
    const rows: PasskeyChallengeEntity[] = await this.challenges.query(
      `DELETE FROM "auth_passkey_challenges" WHERE "id" = $1 RETURNING *`,
      [id],
    );
    const row = rows[0];
    if (!row) return undefined;
    return {
      id: row.id,
      type: row.type as 'registration' | 'authentication',
      ...(row.userId ? { userId: row.userId } : {}),
      ...(row.userHandle ? { userHandle: row.userHandle } : {}),
      createdAt: new Date(row.createdAt),
      expiresAt: new Date(row.expiresAt),
    };
  }

  async savePasskey(record: PasskeyRecord): Promise<void> {
    await this.passkeys.insert({
      id: record.id,
      userId: record.userId,
      userHandle: record.userHandle,
      publicKey: record.publicKey,
      algorithm: record.algorithm,
      counter: record.counter,
      transports: record.transports ?? null,
      createdAt: record.createdAt,
      lastUsedAt: record.lastUsedAt ?? null,
    });
  }

  async getPasskey(id: string): Promise<PasskeyRecord | undefined> {
    const row = await this.passkeys.findOne({ where: { id } });
    return row ? this.toPasskey(row) : undefined;
  }

  async listUserPasskeys(userId: string): Promise<PasskeyRecord[]> {
    const rows = await this.passkeys.find({ where: { userId }, order: { createdAt: 'ASC' } });
    return rows.map((r) => this.toPasskey(r));
  }

  async touchPasskey(id: string, counter: number, usedAt: Date): Promise<boolean> {
    // Conditional atomic update: only move counter up, or keep 0 at 0 for synced passkeys.
    const res = await this.passkeys
      .createQueryBuilder()
      .update(PasskeyEntity)
      .set({ counter, lastUsedAt: usedAt })
      .where('id = :id', { id })
      .andWhere('(counter < :counter OR (counter = 0 AND :counter = 0))', { counter })
      .execute();
    return (res.affected ?? 0) === 1;
  }

  async deletePasskey(id: string, userId: string): Promise<boolean> {
    const res = await this.passkeys.delete({ id, userId });
    return (res.affected ?? 0) > 0;
  }

  private toPasskey(row: PasskeyEntity): PasskeyRecord {
    return {
      id: row.id,
      userId: row.userId,
      userHandle: row.userHandle,
      publicKey: row.publicKey,
      algorithm: row.algorithm,
      counter: Number(row.counter),
      ...(row.transports ? { transports: row.transports } : {}),
      createdAt: new Date(row.createdAt),
      ...(row.lastUsedAt ? { lastUsedAt: new Date(row.lastUsedAt) } : {}),
    };
  }
}
