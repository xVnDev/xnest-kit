/**
 * TypeORM implementation of the NestJS `SessionStore` contract.
 *
 * Persists server-side session state in the `auth_sessions` table through a
 * TypeORM `Repository<SessionEntity>` injected for `SessionEntity`. Reads use
 * `findOne()`/`find()`; writes use query-builder deletes and a conditional
 * update. The constructor registers this instance as the `sessions` source with
 * `AuthenticationStorage`, so the authentication module uses this durable store
 * instead of its in-memory default.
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
import { type AuthenticationStorage, type SessionRecord, type SessionStore } from '@nestjs/authentication';

import { SessionEntity } from '../entities/session.entity.js';

/**
 * Session store backed by `SessionEntity` rows.
 *
 * Implements the `SessionStore` methods used by session cookies: load, create,
 * touch, delete, list and delete-all-for-user. `touchSession()` is a conditional
 * forward-only update, so a stale request cannot resurrect a deleted session;
 * `deleteSession()` resolves from the affected row count so that only one of
 * two concurrent rotations or a rotation and a sign-out can win. The store is
 * bounded by sweeping expired rows when a new session is inserted.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
export class TypeormSessionStore implements SessionStore {
  /**
   * Store registration order: 10, the first of the TypeORM auth stores.
   *
   * `AUTH_TYPEORM_STORES` follows `orderValue`, so this store is registered
   * before refresh tokens, email tokens and the remaining contracts.
   *
   * @see https://docs.nestjs.com/modules.md
   * @see https://docs.nestjs.com/security/authentication.md
   */
  static readonly orderValue = 10;

  /**
   * Creates the store and registers it as the `sessions` source.
   *
   * @param repo TypeORM repository for `SessionEntity`, used for every session read and write.
   * @param storage Authentication storage registry; `registerSource({ sessions: this })`
   * binds this instance to the `SessionStore` contract.
   * @see https://docs.nestjs.com/providers.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  constructor(
    @InjectRepository(SessionEntity)
    private readonly repo: Repository<SessionEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  /**
   * Loads a session by its id.
   *
   * @param id Session id (the hash of the cookie token).
   * @returns The stored `SessionRecord`, or `undefined` when the session does not exist.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async getSession(id: string): Promise<SessionRecord | undefined> {
    const row = await this.repo.findOne({ where: { id } });
    return row ? this.toRecord(row) : undefined;
  }

  /**
   * Inserts a new session after sweeping expired sessions to keep the store bounded.
   *
   * @param record Session state to persist, including creation and expiry timestamps.
   * @returns A promise that resolves once the row is inserted.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/application/configuration.md
   */
  async createSession(record: SessionRecord): Promise<void> {
    // Bound store: drop expired sessions.
    await this.repo
      .createQueryBuilder()
      .delete()
      .where('expiresAt <= :now', { now: record.createdAt })
      .execute();
    await this.repo.insert(this.toEntity(record) as any);
  }

  /**
   * Refreshes the last-active timestamp with a conditional, forward-only update.
   *
   * The update only matches an existing row whose `lastActiveAt` is older than
   * the supplied value, so it never moves activity backwards and never
   * resurrects a session removed by a sign-out. The contract treats this write as
   * best-effort; failures do not invalidate the request.
   *
   * @param id Session id to touch.
   * @param lastActiveAt New activity timestamp, stored only when it advances the row.
   * @returns A promise that resolves when the conditional update has run.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    // Conditional forward-only update; do not resurrect deleted sessions.
    await this.repo
      .createQueryBuilder()
      .update(SessionEntity)
      .set({ lastActiveAt })
      .where('id = :id', { id })
      .andWhere('lastActiveAt < :lastActiveAt', { lastActiveAt })
      .execute();
  }

  /**
   * Deletes one session and reports whether a row was actually removed.
   *
   * The single `DELETE` and its affected-row count make concurrent deletes or a
   * rotation racing a sign-out deterministic: only one caller can claim the row.
   *
   * @param id Session id to delete.
   * @returns `true` when the session existed and was deleted, `false` otherwise.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async deleteSession(id: string): Promise<boolean> {
    const res = await this.repo.delete({ id });
    return (res.affected ?? 0) > 0;
  }

  /**
   * Lists every session belonging to a user, for session management endpoints.
   *
   * @param userId User whose sessions should be listed.
   * @returns All `SessionRecord` rows for that user; an empty array when there are none.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.repo.find({ where: { userId } });
    return rows.map((r) => this.toRecord(r));
  }

  /**
   * Deletes every session belonging to a user, e.g. on sign-out everywhere.
   *
   * @param userId User whose sessions should all be removed.
   * @returns A promise that resolves once the delete has run.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async deleteUserSessions(userId: string): Promise<void> {
    await this.repo.delete({ userId });
  }

  private toRecord(row: SessionEntity): SessionRecord {
    return {
      id: row.id,
      userId: row.userId,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      lastActiveAt: row.lastActiveAt,
      ...(row.mfa ? { mfa: row.mfa } : {}),
      ...(row.metadata ? { metadata: row.metadata } : {}),
    };
  }

  private toEntity(record: SessionRecord): SessionEntity {
    return this.repo.create({
      id: record.id,
      userId: record.userId,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      lastActiveAt: record.lastActiveAt,
      mfa: record.mfa ?? null,
      metadata: ((record.metadata as Record<string, unknown> | undefined) ?? null) as any,
    });
  }
}
