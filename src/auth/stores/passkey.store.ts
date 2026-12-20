/**
 * TypeORM implementation of the NestJS `PasskeyStore` contract.
 *
 * WebAuthn credentials live in `auth_passkeys`, and one-time challenges in
 * `auth_passkey_challenges`. Challenges are spent with a single conditional
 * delete; a signature counter only moves forward, which stops a cloned
 * authenticator while accepting synced passkeys that always report zero.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  type AuthenticationStorage,
  type PasskeyChallengeRecord,
  type PasskeyRecord,
  type PasskeyStore,
} from '@nestjs/authentication';

import { PasskeyChallengeEntity } from '../entities/passkey-challenge.entity.js';
import { PasskeyEntity } from '../entities/passkey.entity.js';

/**
 * Passkey store backed by credential and challenge repositories.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
export class TypeormPasskeyStore implements PasskeyStore {
  /** Store registration order: last in the provider chain. */
  static readonly orderValue = 90;

  /**
   * Creates the store and registers it as the `passkeys` source.
   *
   * @param passkeys - Repository for registered credentials.
   * @param challenges - Repository for one-time WebAuthn challenges.
   * @param storage - Authentication storage registry for this source.
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  constructor(
    @InjectRepository(PasskeyEntity)
    private readonly passkeys: Repository<PasskeyEntity>,
    @InjectRepository(PasskeyChallengeEntity)
    private readonly challenges: Repository<PasskeyChallengeEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ passkeys: this });
  }

  /**
   * Saves a challenge after sweeping expired ones.
   *
   * @param record - Challenge id, type, optional user and lifetime.
   * @returns A promise that resolves when the row is stored.
   * @see https://docs.nestjs.com/security/authentication.md
   */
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

  /**
   * Spends a challenge with one conditional delete.
   *
   * @param id - Challenge id handed to the browser.
   * @returns The challenge, or `undefined` when it was already used.
   * @see https://docs.nestjs.com/security/authentication.md
   */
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

  /**
   * Stores a newly registered credential.
   *
   * @param record - Credential id, public key, algorithm and counter.
   * @returns A promise that resolves when the row is stored.
   * @see https://docs.nestjs.com/security/authentication.md
   */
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

  /**
   * Finds one credential by its id.
   *
   * @param id - Credential id encoded as base64url.
   * @returns The passkey record, or `undefined` when unknown.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  async getPasskey(id: string): Promise<PasskeyRecord | undefined> {
    const row = await this.passkeys.findOne({ where: { id } });
    return row ? this.toPasskey(row) : undefined;
  }

  /**
   * Lists a user's passkeys, oldest first.
   *
   * @param userId - Owner of the credentials.
   * @returns The user's registered passkeys.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  async listUserPasskeys(userId: string): Promise<PasskeyRecord[]> {
    const rows = await this.passkeys.find({ where: { userId }, order: { createdAt: 'ASC' } });
    return rows.map((r) => this.toPasskey(r));
  }

  /**
   * Advances a signature counter only when the assertion moves it forward.
   *
   * @param id - Credential id.
   * @param counter - Counter reported by the authenticator.
   * @param usedAt - Time of the successful assertion.
   * @returns `true` only for the request that won the conditional update.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  async touchPasskey(id: string, counter: number, usedAt: Date): Promise<boolean> {
    const res = await this.passkeys
      .createQueryBuilder()
      .update(PasskeyEntity)
      .set({ counter, lastUsedAt: usedAt })
      .where('id = :id', { id })
      .andWhere('(counter < :counter OR (counter = 0 AND :counter = 0))', { counter })
      .execute();
    return (res.affected ?? 0) === 1;
  }

  /**
   * Removes one of a user's passkeys.
   *
   * @param id - Credential id to remove.
   * @param userId - Owner of the credential.
   * @returns `true` when an owned credential was deleted.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  async deletePasskey(id: string, userId: string): Promise<boolean> {
    const res = await this.passkeys.delete({ id, userId });
    return (res.affected ?? 0) > 0;
  }

  /**
   * Maps a persisted row to the framework record shape.
   *
   * @param row - Entity loaded from `auth_passkeys`.
   * @returns The passkey record with real `Date` values.
   * @see https://docs.nestjs.com/data/typeorm.md
   */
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
