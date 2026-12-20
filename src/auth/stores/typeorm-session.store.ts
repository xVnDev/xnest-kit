import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticationStorage, type SessionRecord, type SessionStore } from '@nestjs/authentication';

import { SessionEntity } from '../entities/session.entity.js';

@Injectable()
export class TypeormSessionStore implements SessionStore {
  /** Store registration order. */
  static readonly orderValue = 10;

  constructor(
    @InjectRepository(SessionEntity)
    private readonly repo: Repository<SessionEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const row = await this.repo.findOne({ where: { id } });
    return row ? this.toRecord(row) : undefined;
  }

  async createSession(record: SessionRecord): Promise<void> {
    // Bound store: drop expired sessions.
    await this.repo
      .createQueryBuilder()
      .delete()
      .where('expiresAt <= :now', { now: record.createdAt })
      .execute();
    await this.repo.insert(this.toEntity(record) as any);
  }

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

  async deleteSession(id: string): Promise<boolean> {
    const res = await this.repo.delete({ id });
    return (res.affected ?? 0) > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.repo.find({ where: { userId } });
    return rows.map((r) => this.toRecord(r));
  }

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
