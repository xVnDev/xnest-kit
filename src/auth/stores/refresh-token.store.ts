/**
 * TypeORM implementation of the NestJS `RefreshTokenStore` contract.
 *
 * Refresh-token state is split across two repositories: `Repository<RefreshTokenEntity>`
 * for individual rotating tokens and `Repository<RefreshTokenFamilyEntity>` for the
 * family that survives rotation. The family row is what makes revocation durable:
 * a successor token saved after a family was revoked is still treated as revoked.
 * Both writes use ordered row locks / conditional updates so concurrent refreshes,
 * revoked tokens and revocation calls cannot race. The constructor registers this
 * instance as the `refreshTokens` source with `AuthenticationStorage`.
 *
 * See [Authentication](https://docs.nestjs.com/security/authentication.md) and
 * [TypeORM](https://docs.nestjs.com/data/typeorm.md) for the store contract and
 * repository usage.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/providers.md
 */
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { type AuthenticationStorage, type RefreshTokenRecord, type RefreshTokenStore } from '@nestjs/authentication';

import { RefreshTokenEntity } from '../entities/refresh-token.entity.js';
import { RefreshTokenFamilyEntity } from '../entities/refresh-token-family.entity.js';

/**
 * Rotating refresh-token store backed by token and family `TypeORM` repositories.
 *
 * Implements the `RefreshTokenStore` contract: token lookup and insert, single-use
 * marking, family and per-user revocation, and revoked-family checks. Token use is
 * claimed with a conditional `UPDATE ... WHERE "usedAt" IS NULL`; family revocation
 * runs in a transaction with pessimistic locks taken in ascending id order, then
 * upserts the family as revoked so tokens saved later are covered. The store stays
 * bounded by deleting expired tokens and families on insert.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
export class TypeormRefreshTokenStore implements RefreshTokenStore {
  /**
   * Store registration order: 20, immediately after `SessionStore`.
   *
   * `AUTH_TYPEORM_STORES` follows `orderValue`, keeping registration deterministic
   * ahead of email tokens and the remaining contracts.
   *
   * @see https://docs.nestjs.com/modules.md
   * @see https://docs.nestjs.com/security/authentication.md
   */
  static readonly orderValue = 20;

  /**
   * Creates the store with its two repositories and registers it as the
   * `refreshTokens` source.
   *
   * @param repo Repository for `RefreshTokenEntity`, holding individual tokens.
   * @param families Repository for `RefreshTokenFamilyEntity`, holding revocation
   * and absolute family expiry state shared by a rotation chain.
   * @param storage Authentication storage registry; `registerSource({ refreshTokens: this })`
   * binds this instance to the `RefreshTokenStore` contract.
   * @see https://docs.nestjs.com/providers.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  constructor(
    @InjectRepository(RefreshTokenEntity)
    private readonly repo: Repository<RefreshTokenEntity>,
    @InjectRepository(RefreshTokenFamilyEntity)
    private readonly families: Repository<RefreshTokenFamilyEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  /**
   * Loads one refresh token by id.
   *
   * @param id Refresh-token id.
   * @returns The stored `RefreshTokenRecord`, or `undefined` when it is unknown.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const row = await this.repo.findOne({ where: { id } });
    return row ? this.toRecord(row) : undefined;
  }

  /**
   * Inserts a newly issued refresh token and maintains its family row.
   *
   * Expired tokens and families are swept first to bound the store. The family
   * row is inserted with `orIgnore()` and then updated, so a token saved after a
   * revocation cannot clear that revocation. Family expiry and owner are refreshed
   * from the new record before the token is inserted.
   *
   * @param record Refresh token to persist, including its family id and absolute family expiry.
   * @returns A promise that resolves once the token and family rows are written.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/application/configuration.md
   */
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

  /**
   * Atomically marks a token as used, claiming it for a single refresh.
   *
   * The `UPDATE` only matches a row whose `usedAt` is null, so a thief and the
   * owner refreshing at the same time cannot both win. The affected-row count
   * tells the caller whether this invocation performed the claim.
   *
   * @param id Refresh-token id to consume.
   * @param at Timestamp to record as the use time.
   * @returns `true` only when this call was the one that marked an unused token as used.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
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

  /**
   * Revokes an entire refresh-token family.
   *
   * Runs in a transaction: matching token ids are locked with a pessimistic write
   * lock in ascending id order to avoid deadlocks, then conditionally marked
   * revoked. A family row is upserted as revoked so any successor token saved
   * after this call is revoked too, and its `revokedAt` is set if not already set.
   *
   * @param familyId Family whose tokens and family row should be revoked.
   * @returns A promise that resolves once revocation is committed.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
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

  /**
   * Reports whether a family must be treated as revoked.
   *
   * A family counts as revoked when its family row has a `revokedAt`, or when any
   * token in the family has been revoked; the latter also covers legacy rows.
   *
   * @param familyId Family to check.
   * @returns `true` when the family row or any of its tokens is revoked.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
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

  /**
   * Revokes every refresh-token family belonging to a user.
   *
   * Family ids are de-duplicated and sorted before each is passed to
   * `revokeRefreshTokenFamily()`, which keeps locking order consistent across
   * concurrent revocations. Family rows for the user are then marked revoked even
   * when no token rows remain for a given family.
   *
   * @param userId User whose refresh-token families should all be revoked.
   * @returns A promise that resolves once all families are revoked.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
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
