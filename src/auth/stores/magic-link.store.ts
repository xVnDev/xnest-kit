/**
 * TypeORM implementation of the NestJS `MagicLinkStore` contract.
 *
 * Pending passwordless sign-in links are stored in the `auth_magic_links` table
 * through a TypeORM `Repository<MagicLinkEntity>` injected for `MagicLinkEntity`.
 * Each save first deletes expired rows to keep the store bounded, and consumption
 * is an atomic `DELETE ... RETURNING`, so one link cannot sign in two browsers.
 * The constructor registers this instance as the `magicLinks` source with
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
import { type AuthenticationStorage, type MagicLinkRecord, type MagicLinkStore } from '@nestjs/authentication';

import { MagicLinkEntity } from '../entities/magic-link.entity.js';

/**
 * Magic-link store backed by `MagicLinkEntity` rows.
 *
 * Implements the `MagicLinkStore` contract with a bounded insert and a single-use
 * consume. The `DELETE ... RETURNING` in `consumeMagicLink()` removes and returns
 * the row in one statement, so a link cannot be replayed by two browsers even if
 * both requests arrive at the same time.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
export class TypeormMagicLinkStore implements MagicLinkStore {
  /**
   * Store registration order: 50, after MFA.
   *
   * `AUTH_TYPEORM_STORES` follows `orderValue`, keeping magic links ahead of
   * their one-time codes and the remaining contracts.
   *
   * @see https://docs.nestjs.com/modules.md
   * @see https://docs.nestjs.com/security/authentication.md
   */
  static readonly orderValue = 50;

  /**
   * Creates the store and registers it as the `magicLinks` source.
   *
   * @param repo TypeORM repository for `MagicLinkEntity`, used for all link reads and writes.
   * @param storage Authentication storage registry; `registerSource({ magicLinks: this })`
   * binds this instance to the `MagicLinkStore` contract.
   * @see https://docs.nestjs.com/providers.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  constructor(
    @InjectRepository(MagicLinkEntity)
    private readonly repo: Repository<MagicLinkEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ magicLinks: this });
  }

  /**
   * Saves a pending magic link after sweeping expired links to bound the store.
   *
   * @param record Magic link to persist, including email, expiry and optional redirect target.
   * @returns A promise that resolves once the link row is inserted.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/application/configuration.md
   */
  async saveMagicLink(record: MagicLinkRecord): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .delete()
      .where('expiresAt <= :now', { now: record.createdAt })
      .execute();
    await this.repo.insert({
      id: record.id,
      email: record.email,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      redirectTo: record.redirectTo ?? null,
    });
  }

  /**
   * Atomically consumes a magic link.
   *
   * The `DELETE ... RETURNING` is a single statement, so only one caller can
   * obtain the record and sign in with this link.
   *
   * @param id Magic-link id.
   * @returns The consumed `MagicLinkRecord`, or `undefined` when the link is unknown or already used.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async consumeMagicLink(id: string): Promise<MagicLinkRecord | undefined> {
    const rows: MagicLinkEntity[] = await this.repo.query(
      `DELETE FROM "auth_magic_links" WHERE "id" = $1 RETURNING *`,
      [id],
    );
    const row = rows[0];
    if (!row) return undefined;
    return {
      id: row.id,
      email: row.email,
      createdAt: new Date(row.createdAt),
      expiresAt: new Date(row.expiresAt),
      ...(row.redirectTo ? { redirectTo: row.redirectTo } : {}),
    };
  }
}
