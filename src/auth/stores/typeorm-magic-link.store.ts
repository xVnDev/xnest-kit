import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticationStorage, type MagicLinkRecord, type MagicLinkStore } from '@nestjs/authentication';

import { AuthMagicLinkEntity } from '../entities/auth-magic-link.entity.js';

@Injectable()
export class TypeormMagicLinkStore implements MagicLinkStore {
  constructor(
    @InjectRepository(AuthMagicLinkEntity)
    private readonly repo: Repository<AuthMagicLinkEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ magicLinks: this });
  }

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

  async consumeMagicLink(id: string): Promise<MagicLinkRecord | undefined> {
    const rows: AuthMagicLinkEntity[] = await this.repo.query(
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
