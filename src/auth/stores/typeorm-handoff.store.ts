import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticationStorage, type HandoffRecord, type HandoffStore } from '@nestjs/authentication';

import { AuthHandoffEntity } from '../entities/auth-handoff.entity.js';

@Injectable()
export class TypeormHandoffStore implements HandoffStore {
  constructor(
    @InjectRepository(AuthHandoffEntity)
    private readonly repo: Repository<AuthHandoffEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ handoffs: this });
  }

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

  async getHandoff(id: string): Promise<HandoffRecord | undefined> {
    const row = await this.repo.findOne({ where: { id } });
    return row ? this.toRecord(row) : undefined;
  }

  async consumeHandoff(id: string): Promise<HandoffRecord | undefined> {
    const rows: AuthHandoffEntity[] = await this.repo.query(
      `DELETE FROM "auth_handoffs" WHERE "id" = $1 RETURNING *`,
      [id],
    );
    const row = rows[0];
    return row ? this.toRecord(row) : undefined;
  }

  private toRecord(row: AuthHandoffEntity): HandoffRecord {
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
