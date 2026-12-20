import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  AuthenticationStorage,
  type EmailTokenPurpose,
  type EmailTokenRecord,
  type EmailTokenStore,
} from '@nestjs/authentication';

import { EmailTokenEntity } from '../entities/email-token.entity.js';

@Injectable()
export class TypeormEmailTokenStore implements EmailTokenStore {
  /** Store registration order. */
  static readonly orderValue = 30;

  constructor(
    @InjectRepository(EmailTokenEntity)
    private readonly repo: Repository<EmailTokenEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ emailTokens: this });
  }

  async saveEmailToken(record: EmailTokenRecord): Promise<void> {
    // Bound store + allow re-save of consumed record (plain insert).
    await this.repo
      .createQueryBuilder()
      .delete()
      .where('expiresAt <= :now', { now: record.createdAt })
      .execute();
    await this.repo.insert(this.toEntity(record));
  }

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
