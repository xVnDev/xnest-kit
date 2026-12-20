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

export class TypeormRefreshTokenStore implements RefreshTokenStore {
  /** Store registration order. */
  static readonly orderValue = 20;

  constructor(
    @InjectRepository(RefreshTokenEntity)
    private readonly repo: Repository<RefreshTokenEntity>,
    @InjectRepository(RefreshTokenFamilyEntity)
    private readonly families: Repository<RefreshTokenFamilyEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const row = await this.repo.findOne({ where: { id } });
    return row ? this.toRecord(row) : undefined;
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    // Bound store: drop expired families/tokens.
    await this.repo
      .createQueryBuilder()
      .delete()
      .where('"familyExpiresAt" <= :now', { now: record.createdAt })
      .execute();
    await this.families
      .createQueryBuilder()
      .delete()
      .where('"familyExpiresAt" <= :now', { now: record.createdAt })
      .execute();

    // Preserve revocation: a token may be saved after the family was revoked (race),
    // and revocation must still apply.
    await this.families
      .createQueryBuilder()
      .insert()
      .into(RefreshTokenFamilyEntity)
      .values({
        familyId: record.familyId,
        userId: record.userId,
        revokedAt: null,
        familyExpiresAt: record.familyExpiresAt,
      })
      .orIgnore()
      .execute();
    await this.families
      .createQueryBuilder()
      .update(RefreshTokenFamilyEntity)
      .set({ familyExpiresAt: record.familyExpiresAt, userId: record.userId })
      .where('"familyId" = :familyId', { familyId: record.familyId })
      .execute();
    await this.repo.insert(this.toEntity(record) as any);
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const res = await this.repo
      .createQueryBuilder()
      .update(RefreshTokenEntity)
      .set({ usedAt: at })
      .where('id = :id', { id })
      .andWhere('"usedAt" IS NULL')
      .execute();
    return (res.affected ?? 0) === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    const now = new Date();
    const rows = await this.repo.find({
      where: { familyId },
      select: { id: true, userId: true, familyExpiresAt: true },
    });
    const ids = rows.map((r) => r.id).sort();
    const userId = rows[0]?.userId ?? null;
    const familyExpiresAt = rows[0]?.familyExpiresAt ?? new Date(now.getTime() + 1);

    await this.repo.manager.transaction(async (m) => {
      if (ids.length > 0) {
        // lock rows in id order to avoid deadlocks
        await m
          .createQueryBuilder(RefreshTokenEntity, 't')
          .setLock('pessimistic_write')
          .where('t.id IN (:...ids)', { ids })
          .orderBy('t.id', 'ASC')
          .getMany();
        await m
          .createQueryBuilder()
          .update(RefreshTokenEntity)
          .set({ revokedAt: now })
          .where({ id: In(ids) })
          .andWhere('"revokedAt" IS NULL')
          .execute();
      }
      // mark family revoked (covers tokens saved after revocation)
      await m.upsert(
        RefreshTokenFamilyEntity,
        { familyId, userId, revokedAt: now, familyExpiresAt },
        ['familyId'],
      );
      await m
        .createQueryBuilder()
        .update(RefreshTokenFamilyEntity)
        .set({ revokedAt: now })
        .where('"familyId" = :familyId', { familyId })
        .andWhere('"revokedAt" IS NULL')
        .execute();
    });
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const row = await this.families.findOne({ where: { familyId } });
    if (row?.revokedAt) return true;
    // also treat any revoked token as revoked family
    const any = await this.repo
      .createQueryBuilder('t')
      .where('t.familyId = :familyId', { familyId })
      .andWhere('t.revokedAt IS NOT NULL')
      .getExists();
    return any;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    const rows = await this.repo.find({ where: { userId }, select: { familyId: true } });
    const familyIds = [...new Set(rows.map((r) => r.familyId))].sort();
    for (const familyId of familyIds) {
      await this.revokeRefreshTokenFamily(familyId);
    }
    // also revoke family rows for user
    await this.families
      .createQueryBuilder()
      .update(RefreshTokenFamilyEntity)
      .set({ revokedAt: new Date() })
      .where('"userId" = :userId', { userId })
      .andWhere('"revokedAt" IS NULL')
      .execute();
  }

  private toRecord(row: RefreshTokenEntity): RefreshTokenRecord {
    return {
      id: row.id,
      familyId: row.familyId,
      userId: row.userId,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      familyExpiresAt: row.familyExpiresAt,
      ...(row.usedAt ? { usedAt: row.usedAt } : {}),
      ...(row.claims ? { claims: row.claims } : {}),
    };
  }

  private toEntity(record: RefreshTokenRecord): RefreshTokenEntity {
    return this.repo.create({
      id: record.id,
      familyId: record.familyId,
      userId: record.userId,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      familyExpiresAt: record.familyExpiresAt,
      usedAt: record.usedAt ?? null,
      claims: ((record.claims as Record<string, unknown> | undefined) ?? null) as any,
      revokedAt: null,
    });
  }
}
