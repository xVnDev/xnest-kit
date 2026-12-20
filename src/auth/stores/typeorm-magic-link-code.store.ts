import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  AuthenticationStorage,
  type MagicLinkCodeRecord,
  type MagicLinkCodeStore,
} from '@nestjs/authentication';

import { AuthMagicLinkCodeEntity } from '../entities/auth-magic-link-code.entity.js';

@Injectable()
export class TypeormMagicLinkCodeStore implements MagicLinkCodeStore {
  constructor(
    @InjectRepository(AuthMagicLinkCodeEntity)
    private readonly repo: Repository<AuthMagicLinkCodeEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ magicLinkCodes: this });
  }

  async saveMagicLinkCode(record: MagicLinkCodeRecord, maxPerEmail: number): Promise<boolean> {
    return this.repo.manager.transaction(async (m) => {
      await m
        .createQueryBuilder()
        .delete()
        .from(AuthMagicLinkCodeEntity)
        .where('"expiresAt" <= :now', { now: record.createdAt })
        .execute();
      await m.insert(AuthMagicLinkCodeEntity, {
        id: record.id,
        key: record.key,
        hash: record.hash,
        linkId: record.linkId,
        email: record.email,
        attempts: record.attempts,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
      });
      const count = await m.count(AuthMagicLinkCodeEntity, { where: { email: record.email } });
      if (count > maxPerEmail) {
        await m.delete(AuthMagicLinkCodeEntity, { id: record.id });
        return false;
      }
      return true;
    });
  }

  async attemptMagicLinkCodes(key: string): Promise<MagicLinkCodeRecord[]> {
    // Atomic increment per row via RETURNING.
    const rows: AuthMagicLinkCodeEntity[] = await this.repo.query(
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

  async deleteMagicLinkCode(id: string): Promise<void> {
    await this.repo.delete({ id });
  }
}
