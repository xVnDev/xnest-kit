import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  AuthenticationStorage,
  type MagicLinkCodeRecord,
  type MagicLinkCodeStore,
} from '@nestjs/authentication';

import { MagicLinkCodeEntity } from '../entities/magic-link-code.entity.js';

@Injectable()
export class TypeormMagicLinkCodeStore implements MagicLinkCodeStore {
  /** Store registration order. */
  static readonly orderValue = 60;

  constructor(
    @InjectRepository(MagicLinkCodeEntity)
    private readonly repo: Repository<MagicLinkCodeEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ magicLinkCodes: this });
  }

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

  async deleteMagicLinkCode(id: string): Promise<void> {
    await this.repo.delete({ id });
  }
}
