import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { AuthenticationStorage, type RefreshTokenRecord, type RefreshTokenStore } from '@nestjs/authentication';

import { AuthRefreshTokenEntity } from '../entities/auth-refresh-token.entity.js';
import { AuthRefreshTokenFamilyEntity } from '../entities/auth-refresh-token-family.entity.js';

@Injectable()
export class TypeormRefreshTokenStore implements RefreshTokenStore {
  constructor(
    @InjectRepository(AuthRefreshTokenEntity)
    private readonly repo: Repository<AuthRefreshTokenEntity>,
    @InjectRepository(AuthRefreshTokenFamilyEntity)
    private readonly families: Repository<AuthRefreshTokenFamilyEntity>,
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
      .into(AuthRefreshTokenFamilyEntity)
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
      .update(AuthRefreshTokenFamilyEntity)
      .set({ familyExpiresAt: record.familyExpiresAt, userId: record.userId })
      .where('"familyId" = :familyId', { familyId: record.familyId })
      .execute();
    await this.repo.insert(this.toEntity(record) as any);
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const res = await this.repo
      .createQueryBuilder()
      .update(AuthRefreshTokenEntity)
      .set({ usedAt: at })
      .where('id = :id', { id })
      .andWhere('"usedAt" IS NULL')
      .execute();
    return (res.affected ?? 0) === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    const now = new Date();
    const rows = await this.repo.find({ where: { familyId }, select: { id: true, userId: true, familyExpiresAt: true } });
    const ids = rows.map((r) => r.id).sort();
    const userId = rows[0]?.userId ?? null;
    const familyExpiresAt = rows[0]?.familyExpiresAt ?? new Date(now.getTime() + 1);

    await this.repo.manager.transaction(async (m) => {
      if (ids.length > 0) {
        // lock rows in id order to avoid deadlocks
        await m
          .createQueryBuilder(AuthRefreshTokenEntity, 't')
          .setLock('pessimistic_write')
          .where('t.id IN (:...ids)', { ids })
          .orderBy('t.id', 'ASC')
          .getMany();
        await m
          .createQueryBuilder()
          .update(AuthRefreshTokenEntity)
          .set({ revokedAt: now })
          .where({ id: In(ids) })
          .andWhere('"revokedAt" IS NULL')
          .execute();
      }
      // mark family revoked (covers tokens saved after revocation)
      await m.upsert(
        AuthRefreshTokenFamilyEntity,
        { familyId, userId, revokedAt: now, familyExpiresAt },
        ['familyId'],
      );
      await m
        .createQueryBuilder()
        .update(AuthRefreshTokenFamilyEntity)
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
      .update(AuthRefreshTokenFamilyEntity)
      .set({ revokedAt: new Date() })
      .where('"userId" = :userId', { userId })
      .andWhere('"revokedAt" IS NULL')
      .execute();
  }

  private toRecord(row: AuthRefreshTokenEntity): RefreshTokenRecord {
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

  private toEntity(record: RefreshTokenRecord): AuthRefreshTokenEntity {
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
