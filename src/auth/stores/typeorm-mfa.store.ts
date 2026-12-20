import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticationStorage, type MfaStore, type TotpRecord } from '@nestjs/authentication';

import { AuthMfaEntity } from '../entities/auth-mfa.entity.js';
import { AuthMfaFailureEntity } from '../entities/auth-mfa-failure.entity.js';
import { AuthMfaRecoveryCodeEntity } from '../entities/auth-mfa-recovery-code.entity.js';

@Injectable()
export class TypeormMfaStore implements MfaStore {
  constructor(
    @InjectRepository(AuthMfaEntity)
    private readonly mfa: Repository<AuthMfaEntity>,
    @InjectRepository(AuthMfaRecoveryCodeEntity)
    private readonly codes: Repository<AuthMfaRecoveryCodeEntity>,
    @InjectRepository(AuthMfaFailureEntity)
    private readonly failures: Repository<AuthMfaFailureEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ mfa: this });
  }

  async getTotp(userId: string): Promise<TotpRecord | undefined> {
    const row = await this.mfa.findOne({ where: { userId } });
    if (!row) return undefined;
    return {
      secret: row.secret,
      confirmed: row.confirmed,
      ...(row.pendingSecret ? { pendingSecret: row.pendingSecret } : {}),
      ...(row.lastUsedStep !== null && row.lastUsedStep !== undefined
        ? { lastUsedStep: Number(row.lastUsedStep) }
        : {}),
    };
  }

  async saveTotp(userId: string, record: TotpRecord | null): Promise<void> {
    if (record === null) {
      await this.mfa.delete({ userId });
      return;
    }
    // Upsert that never lowers lastUsedStep.
    await this.mfa.query(
      `INSERT INTO "auth_mfa" ("userId","secret","confirmed","pendingSecret","lastUsedStep")
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT ("userId") DO UPDATE SET
         "secret" = EXCLUDED."secret",
         "confirmed" = EXCLUDED."confirmed",
         "pendingSecret" = EXCLUDED."pendingSecret",
         "lastUsedStep" = GREATEST("auth_mfa"."lastUsedStep", EXCLUDED."lastUsedStep")`,
      [
        userId,
        record.secret,
        record.confirmed,
        record.pendingSecret ?? null,
        record.lastUsedStep ?? null,
      ],
    );
  }

  async claimTotpStep(userId: string, step: number): Promise<boolean> {
    // Atomic conditional update: only if step is greater than stored.
    const res = await this.mfa
      .createQueryBuilder()
      .update(AuthMfaEntity)
      .set({ lastUsedStep: step })
      .where('"userId" = :userId', { userId })
      .andWhere('("lastUsedStep" IS NULL OR "lastUsedStep" < :step)', { step })
      .execute();
    return (res.affected ?? 0) === 1;
  }

  async saveRecoveryCodes(userId: string, hashes: string[]): Promise<void> {
    await this.mfa.manager.transaction(async (m) => {
      await m.delete(AuthMfaRecoveryCodeEntity, { userId });
      if (hashes.length > 0) {
        await m.insert(
          AuthMfaRecoveryCodeEntity,
          hashes.map((hash) => ({ hash, userId })),
        );
      }
    });
  }

  async consumeRecoveryCode(userId: string, hash: string): Promise<boolean> {
    const res = await this.codes.delete({ userId, hash });
    return (res.affected ?? 0) === 1;
  }

  async countRecoveryCodes(userId: string): Promise<number> {
    return this.codes.count({ where: { userId } });
  }

  async recordMfaFailure(userId: string, windowMs: number, now: number): Promise<number> {
    // Record first (committed on its own), then count - each visible to others.
    await this.failures.insert({ userId, at: String(now) });
    const cutoff = now - windowMs;
    const rows = await this.failures.query(
      `SELECT COUNT(*)::int AS "count" FROM "auth_mfa_failures" WHERE "userId" = $1 AND "at" > $2`,
      [userId, String(cutoff)],
    );
    return Number(rows[0]?.count ?? 0);
  }

  async countMfaFailures(userId: string, windowMs: number, now: number): Promise<number> {
    const cutoff = now - windowMs;
    const rows = await this.failures.query(
      `SELECT COUNT(*)::int AS "count" FROM "auth_mfa_failures" WHERE "userId" = $1 AND "at" > $2`,
      [userId, String(cutoff)],
    );
    return Number(rows[0]?.count ?? 0);
  }

  async clearMfaFailures(userId: string): Promise<void> {
    await this.failures.delete({ userId });
  }
}
