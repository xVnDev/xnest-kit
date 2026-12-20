/**
 * TypeORM implementation of the NestJS `EmailTokenStore` contract.
 *
 * Email verification and password-reset tokens are stored in the `auth_email_tokens`
 * table via a TypeORM `Repository<EmailTokenEntity>` injected for `EmailTokenEntity`.
 * Inserts sweep expired rows to keep the store bounded; consumption is a single
 * atomic `DELETE ... WHERE "id" = $1 AND "purpose" = $2 RETURNING *`, so a token can
 * only be used once and only for its intended purpose. The constructor registers
 * this instance as the `emailTokens` source with `AuthenticationStorage`.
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
import { type AuthenticationStorage, type EmailTokenPurpose, type EmailTokenRecord, type EmailTokenStore } from '@nestjs/authentication';

import { EmailTokenEntity } from '../entities/email-token.entity.js';

/**
 * Email-token store backed by `EmailTokenEntity` rows.
 *
 * Implements the `EmailTokenStore` contract for email verification and password
 * reset links. `consumeEmailToken()` is an atomic get-and-delete: the id and the
 * purpose are both part of the `DELETE`, so one link cannot set two passwords or
 * verify two addresses, and a token saved for one purpose cannot be consumed for
 * another. Saves first delete expired rows to bound the store.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
export class TypeormEmailTokenStore implements EmailTokenStore {
  /**
   * Store registration order: 30, after sessions and refresh tokens.
   *
   * `AUTH_TYPEORM_STORES` follows `orderValue`, keeping this contract ahead of
   * MFA and the remaining stores.
   *
   * @see https://docs.nestjs.com/modules.md
   * @see https://docs.nestjs.com/security/authentication.md
   */
  static readonly orderValue = 30;

  /**
   * Creates the store and registers it as the `emailTokens` source.
   *
   * @param repo TypeORM repository for `EmailTokenEntity`, used for all token reads and writes.
   * @param storage Authentication storage registry; `registerSource({ emailTokens: this })`
   * binds this instance to the `EmailTokenStore` contract.
   * @see https://docs.nestjs.com/providers.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  constructor(
    @InjectRepository(EmailTokenEntity)
    private readonly repo: Repository<EmailTokenEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ emailTokens: this });
  }

  /**
   * Saves an email token after sweeping expired tokens to bound the store.
   *
   * A plain insert is used deliberately: re-saving a consumed record is allowed.
   *
   * @param record Email token to persist, with its purpose, owner, email and expiry.
   * @returns A promise that resolves once the token row is inserted.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/application/configuration.md
   */
  async saveEmailToken(record: EmailTokenRecord): Promise<void> {
    // Bound store + allow re-save of consumed record (plain insert).
    await this.repo
      .createQueryBuilder()
      .delete()
      .where('expiresAt <= :now', { now: record.createdAt })
      .execute();
    await this.repo.insert(this.toEntity(record));
  }

  /**
   * Atomically consumes an email token for a specific purpose.
   *
   * The `DELETE ... RETURNING` matches both id and purpose in one statement, so
   * the token is single-use and purpose-bound even under concurrent requests:
   * only one caller can receive the returned record.
   *
   * @param id Email-token id.
   * @param purpose Intended use of the token, e.g. verification or password reset.
   * @returns The consumed `EmailTokenRecord`, or `undefined` when no matching token exists.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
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

  /**
   * Deletes all pending email tokens for a user and purpose.
   *
   * @param userId User whose tokens should be removed.
   * @param purpose Purpose whose tokens should be removed.
   * @returns A promise that resolves once the delete has run.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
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
