/**
 * TypeORM implementation of the NestJS `HandoffStore` contract.
 *
 * A handoff lets an emailed magic link sign in a token-based client. This store
 * keeps the one-time code hashed in `auth_handoffs`; `consumeHandoff()` deletes
 * the row in a single `DELETE ... RETURNING` statement, so only one caller can
 * spend a code even when requests race.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { type AuthenticationStorage, type HandoffRecord, type HandoffStore } from '@nestjs/authentication';

import { HandoffEntity } from '../entities/handoff.entity.js';

/**
 * Handoff store backed by `HandoffEntity` rows.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
export class TypeormHandoffStore implements HandoffStore {
  /** Store registration order: after OIDC state, before passkeys. */
  static readonly orderValue = 80;

  /**
   * Creates the store and registers it as the `handoffs` source.
   *
   * @param repo - Repository for persisted handoff rows.
   * @param storage - Authentication storage registry for this source.
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  constructor(
    @InjectRepository(HandoffEntity)
    private readonly repo: Repository<HandoffEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ handoffs: this });
  }

  /**
   * Saves a handoff after sweeping expired codes.
   *
   * @param record - Handoff id, user, PKCE challenge and lifetime.
   * @returns A promise that resolves when the row is stored.
   * @see https://docs.nestjs.com/security/authentication.md
   */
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

  /**
   * Reads a handoff without spending it.
   *
   * @param id - Hash of the one-time handoff code.
   * @returns The handoff record, or `undefined` when it is unknown.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  async getHandoff(id: string): Promise<HandoffRecord | undefined> {
    const row = await this.repo.findOne({ where: { id } });
    return row ? this.toRecord(row) : undefined;
  }

  /**
   * Spends a handoff with one conditional delete.
   *
   * @param id - Hash of the one-time handoff code.
   * @returns The handoff record, or `undefined` when it was already used.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  async consumeHandoff(id: string): Promise<HandoffRecord | undefined> {
    const rows: HandoffEntity[] = await this.repo.query(
      `DELETE FROM "auth_handoffs" WHERE "id" = $1 RETURNING *`,
      [id],
    );
    const row = rows[0];
    return row ? this.toRecord(row) : undefined;
  }

  /**
   * Maps a persisted row to the framework record shape.
   *
   * @param row - Entity loaded from `auth_handoffs`.
   * @returns The handoff record with real `Date` values.
   * @see https://docs.nestjs.com/data/typeorm.md
   */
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
