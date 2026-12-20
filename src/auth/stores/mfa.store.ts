/**
 * TypeORM implementation of the NestJS `MfaStore` contract.
 *
 * Second-factor state is split across three injected repositories:
 * `Repository<MfaEntity>` for TOTP secrets and step claims,
 * `Repository<MfaRecoveryCodeEntity>` for one-time recovery codes, and
 * `Repository<MfaFailureEntity>` for failure counters. TOTP saves are an upsert
 * that never lowers `lastUsedStep`, step claims and recovery-code consumption are
 * conditional row operations so codes cannot be replayed, and failure events are
 * inserted and counted in separate committed statements. The constructor registers
 * this instance as the `mfa` source with `AuthenticationStorage`.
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
import { type AuthenticationStorage, type MfaStore, type TotpRecord } from '@nestjs/authentication';

import { MfaEntity } from '../entities/mfa.entity.js';
import { MfaFailureEntity } from '../entities/mfa-failure.entity.js';
import { MfaRecoveryCodeEntity } from '../entities/mfa-recovery-code.entity.js';

/**
 * Multi-factor authentication store backed by TOTP, recovery-code and failure
 * repositories.
 *
 * Implements the `MfaStore` contract: load and save TOTP state, claim a TOTP step
 * with a monotonic conditional update, replace recovery-code batches atomically,
 * consume a single recovery code with a conditional delete, and record/count/clear
 * failures for lockout windows. `saveTotp()` uses `GREATEST()` on the upsert so a
 * save cannot reopen an already claimed step; `recordMfaFailure()` commits its
 * insert before counting so parallel guesses all become visible.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
export class TypeormMfaStore implements MfaStore {
  /**
   * Store registration order: 40, after email tokens.
   *
   * `AUTH_TYPEORM_STORES` follows `orderValue`, keeping the MFA contract ahead of
   * magic links and the remaining stores.
   *
   * @see https://docs.nestjs.com/modules.md
   * @see https://docs.nestjs.com/security/authentication.md
   */
  static readonly orderValue = 40;

  /**
   * Creates the store with its three repositories and registers it as the `mfa` source.
   *
   * @param mfa Repository for `MfaEntity`, holding TOTP secrets and the last used step.
   * @param codes Repository for `MfaRecoveryCodeEntity`, holding hashed recovery codes.
   * @param failures Repository for `MfaFailureEntity`, holding failure timestamps.
   * @param storage Authentication storage registry; `registerSource({ mfa: this })`
   * binds this instance to the `MfaStore` contract.
   * @see https://docs.nestjs.com/providers.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  constructor(
    @InjectRepository(MfaEntity)
    private readonly mfa: Repository<MfaEntity>,
    @InjectRepository(MfaRecoveryCodeEntity)
    private readonly codes: Repository<MfaRecoveryCodeEntity>,
    @InjectRepository(MfaFailureEntity)
    private readonly failures: Repository<MfaFailureEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ mfa: this });
  }

  /**
   * Loads the TOTP enrollment state for a user.
   *
   * @param userId User whose TOTP record should be read.
   * @returns The `TotpRecord` (secret, confirmation, pending secret and last used step),
   * or `undefined` when the user has no authenticator enrolled.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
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

  /**
   * Saves or removes a user's TOTP enrollment.
   *
   * A `null` record disables MFA by deleting the row. Otherwise an upsert writes
   * the secret and flags but keeps the larger `lastUsedStep` via `GREATEST()`, so
   * saving an older record can never lower or reopen a step that was already claimed.
   *
   * @param userId User whose enrollment is being changed.
   * @param record New `TotpRecord`, or `null` to remove the authenticator.
   * @returns A promise that resolves once the upsert or delete has run.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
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

  /**
   * Atomically claims a TOTP time step for a user.
   *
   * The conditional `UPDATE` only matches when the stored step is null or lower
   * than the supplied step, so a replayed code from an older step fails and two
   * concurrent claims cannot both win.
   *
   * @param userId User claiming the step.
   * @param step Time-step number to claim.
   * @returns `true` when this call advanced `lastUsedStep`, `false` when the step was already used.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async claimTotpStep(userId: string, step: number): Promise<boolean> {
    // Atomic conditional update: only if step is greater than stored.
    const res = await this.mfa
      .createQueryBuilder()
      .update(MfaEntity)
      .set({ lastUsedStep: step })
      .where('"userId" = :userId', { userId })
      .andWhere('("lastUsedStep" IS NULL OR "lastUsedStep" < :step)', { step })
      .execute();
    return (res.affected ?? 0) === 1;
  }

  /**
   * Replaces a user's entire recovery-code batch in one transaction.
   *
   * The delete and insert share a transaction so a concurrent reader never sees
   * a partially replaced batch; an empty array clears the batch without inserting.
   *
   * @param userId User whose recovery codes are being replaced.
   * @param hashes Hashes of the new single-use recovery codes.
   * @returns A promise that resolves once the batch is committed.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async saveRecoveryCodes(userId: string, hashes: string[]): Promise<void> {
    await this.mfa.manager.transaction(async (m) => {
      await m.delete(MfaRecoveryCodeEntity, { userId });
      if (hashes.length > 0) {
        await m.insert(
          MfaRecoveryCodeEntity,
          hashes.map((hash) => ({ hash, userId })),
        );
      }
    });
  }

  /**
   * Consumes one recovery code.
   *
   * The conditional `DELETE` matches both user and hash, and its affected-row
   * count makes the code single-use: a replayed code finds no row to delete.
   *
   * @param userId User presenting the code.
   * @param hash Hash of the recovery code to consume.
   * @returns `true` when this call consumed an existing code, `false` otherwise.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async consumeRecoveryCode(userId: string, hash: string): Promise<boolean> {
    const res = await this.codes.delete({ userId, hash });
    return (res.affected ?? 0) === 1;
  }

  /**
   * Counts the recovery codes still available to a user.
   *
   * @param userId User whose codes should be counted.
   * @returns The number of unconsumed recovery codes.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async countRecoveryCodes(userId: string): Promise<number> {
    return this.codes.count({ where: { userId } });
  }

  /**
   * Records a failed MFA attempt and returns the count within the lockout window.
   *
   * The insert is committed on its own before the count is read, so a burst of
   * parallel guesses cannot all observe a low count and slip past lockout.
   *
   * @param userId User whose attempt failed.
   * @param windowMs Length of the counting window in milliseconds.
   * @param now Current time in epoch milliseconds.
   * @returns Number of failures recorded since `now - windowMs`, including this one.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/application/configuration.md
   */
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

  /**
   * Counts MFA failures within a lockout window without recording a new one.
   *
   * @param userId User whose failures should be counted.
   * @param windowMs Length of the counting window in milliseconds.
   * @param now Current time in epoch milliseconds.
   * @returns Number of failures recorded since `now - windowMs`.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/application/configuration.md
   */
  async countMfaFailures(userId: string, windowMs: number, now: number): Promise<number> {
    const cutoff = now - windowMs;
    const rows = await this.failures.query(
      `SELECT COUNT(*)::int AS "count" FROM "auth_mfa_failures" WHERE "userId" = $1 AND "at" > $2`,
      [userId, String(cutoff)],
    );
    return Number(rows[0]?.count ?? 0);
  }

  /**
   * Clears all recorded MFA failures for a user, e.g. after a successful code.
   *
   * @param userId User whose failure history should be removed.
   * @returns A promise that resolves once the delete has run.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async clearMfaFailures(userId: string): Promise<void> {
    await this.failures.delete({ userId });
  }
}
