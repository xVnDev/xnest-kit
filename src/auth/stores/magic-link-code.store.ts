/**
 * TypeORM implementation of the NestJS `MagicLinkCodeStore` contract.
 *
 * Numeric sign-in codes that accompany magic links live in the `auth_magic_link_codes`
 * table through a TypeORM `Repository<MagicLinkCodeEntity>` injected for
 * `MagicLinkCodeEntity`. Saves sweep expired rows and enforce a per-email cap;
 * attempts use an atomic `UPDATE ... SET "attempts" = "attempts" + 1 ... RETURNING`,
 * so parallel guesses each receive their own distinct attempt number. The
 * constructor registers this instance as the `magicLinkCodes` source with
 * `AuthenticationStorage`.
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
import { Repository } from 'typeorm';
import { type AuthenticationStorage, type MagicLinkCodeRecord, type MagicLinkCodeStore } from '@nestjs/authentication';

import { MagicLinkCodeEntity } from '../entities/magic-link-code.entity.js';

/**
 * Magic-link code store backed by `MagicLinkCodeEntity` rows.
 *
 * Implements the `MagicLinkCodeStore` contract. `saveMagicLinkCode()` runs its
 * delete, insert and count in a transaction and backs out the insert when the
 * per-email cap is exceeded; `attemptMagicLinkCodes()` increments every matching
 * row atomically and returns the new counts so a burst of guesses cannot all see
 * the same low number. Deletes remove individual codes once their link is done.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
export class TypeormMagicLinkCodeStore implements MagicLinkCodeStore {
  /**
   * Store registration order: 60, immediately after magic links.
   *
   * `AUTH_TYPEORM_STORES` follows `orderValue`, keeping the code contract next to
   * the link contract it complements.
   *
   * @see https://docs.nestjs.com/modules.md
   * @see https://docs.nestjs.com/security/authentication.md
   */
  static readonly orderValue = 60;

  /**
   * Creates the store and registers it as the `magicLinkCodes` source.
   *
   * @param repo TypeORM repository for `MagicLinkCodeEntity`, used for code inserts,
   * counters and deletes.
   * @param storage Authentication storage registry; `registerSource({ magicLinkCodes: this })`
   * binds this instance to the `MagicLinkCodeStore` contract.
   * @see https://docs.nestjs.com/providers.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  constructor(
    @InjectRepository(MagicLinkCodeEntity)
    private readonly repo: Repository<MagicLinkCodeEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ magicLinkCodes: this });
  }

  /**
   * Saves a magic-link code while enforcing the per-email pending-code cap.
   *
   * Within one transaction this sweeps expired codes, inserts the new code, counts
   * the codes for the email, and deletes the new row again if the count exceeds
   * `maxPerEmail`. Returning `false` lets the caller refuse the code instead of
   * letting parallel requests all slip under the cap.
   *
   * @param record Magic-link code to persist, with its key, hash, link id and expiry.
   * @param maxPerEmail Maximum number of pending codes allowed for one email address.
   * @returns `true` when the code was kept, `false` when the cap was exceeded and the row was removed.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/application/configuration.md
   */
  async saveMagicLinkCode(record: MagicLinkCodeRecord, maxPerEmail: number): Promise<boolean> {
    return this.repo.manager.transaction(async (m) => {
      await m
        .createQueryBuilder()
        .delete()
        .from(MagicLinkCodeEntity)
        .where('"expiresAt" <= :now', { now: record.createdAt })
        .execute();
      await m.insert(MagicLinkCodeEntity, {
        id: record.id,
        key: record.key,
        hash: record.hash,
        linkId: record.linkId,
        email: record.email,
        attempts: record.attempts,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
      });
      const count = await m.count(MagicLinkCodeEntity, { where: { email: record.email } });
      if (count > maxPerEmail) {
        await m.delete(MagicLinkCodeEntity, { id: record.id });
        return false;
      }
      return true;
    });
  }

  /**
   * Increments the attempt counter for every code with the given key.
   *
   * The `UPDATE ... RETURNING` increments all matching rows in one atomic
   * statement, so each concurrent guess observes a distinct counter value and
   * attempts cannot be lost or reused.
   *
   * @param key Key identifying the code(s) being tried.
   * @returns All updated `MagicLinkCodeRecord`s with their incremented attempt counts.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async attemptMagicLinkCodes(key: string): Promise<MagicLinkCodeRecord[]> {
    // Atomic increment per row via RETURNING.
    const rows: MagicLinkCodeEntity[] = await this.repo.query(
      `UPDATE "auth_magic_link_codes" SET "attempts" = "attempts" + 1 WHERE "key" = $1 RETURNING *`,
      [key],
    );
    return rows.map((row) => ({
      id: row.id,
      key: row.key,
      hash: row.hash,
      linkId: row.linkId,
      email: row.email,
      attempts: Number(row.attempts),
      createdAt: new Date(row.createdAt),
      expiresAt: new Date(row.expiresAt),
    }));
  }

  /**
   * Deletes one magic-link code, e.g. once its link has been consumed.
   *
   * @param id Magic-link code id to remove.
   * @returns A promise that resolves once the delete has run.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async deleteMagicLinkCode(id: string): Promise<void> {
    await this.repo.delete({ id });
  }
}
