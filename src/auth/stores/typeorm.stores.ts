import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import {
  AuthenticationStorage,
  type EmailTokenPurpose,
  type EmailTokenRecord,
  type EmailTokenStore,
  type HandoffRecord,
  type HandoffStore,
  type MagicLinkCodeRecord,
  type MagicLinkCodeStore,
  type MagicLinkRecord,
  type MagicLinkStore,
  type MfaStore,
  type OidcStateStore,
  type OidcTransaction,
  type PasskeyChallengeRecord,
  type PasskeyRecord,
  type PasskeyStore,
  type RefreshTokenRecord,
  type RefreshTokenStore,
  type SessionRecord,
  type SessionStore,
  type TotpRecord,
} from '@nestjs/authentication';

import { EmailTokenEntity } from '../entities/email-token.entity.js';
import { HandoffEntity } from '../entities/handoff.entity.js';
import { MagicLinkCodeEntity } from '../entities/magic-link-code.entity.js';
import { MagicLinkEntity } from '../entities/magic-link.entity.js';
import { MfaEntity } from '../entities/mfa.entity.js';
import { MfaFailureEntity } from '../entities/mfa-failure.entity.js';
import { MfaRecoveryCodeEntity } from '../entities/mfa-recovery-code.entity.js';
import { OidcStateEntity } from '../entities/oidc-state.entity.js';
import { PasskeyChallengeEntity } from '../entities/passkey-challenge.entity.js';
import { PasskeyEntity } from '../entities/passkey.entity.js';
import { RefreshTokenEntity } from '../entities/refresh-token.entity.js';
import { RefreshTokenFamilyEntity } from '../entities/refresh-token-family.entity.js';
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

@Injectable()
export class TypeormRefreshTokenStore implements RefreshTokenStore {
  /** Store registration order. */
  static readonly orderValue = 20;

  constructor(
    @InjectRepository(RefreshTokenEntity)
    private readonly repo: Repository<RefreshTokenEntity>,
    @InjectRepository(RefreshTokenFamilyEntity)
    private readonly families: Repository<RefreshTokenFamilyEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const row = await this.repo.findOne({ where: { id } });
    return row ? this.toRecord(row) : undefined;
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    // Bound store: drop expired families/tokens.
    await this.repo
      .createQueryBuilder()
      .delete()
      .where('"familyExpiresAt" <= :now', { now: record.createdAt })
      .execute();
    await this.families
      .createQueryBuilder()
      .delete()
      .where('"familyExpiresAt" <= :now', { now: record.createdAt })
      .execute();

    // Preserve revocation: a token may be saved after the family was revoked (race),
    // and revocation must still apply.
    await this.families
      .createQueryBuilder()
      .insert()
      .into(RefreshTokenFamilyEntity)
      .values({
        familyId: record.familyId,
        userId: record.userId,
        revokedAt: null,
        familyExpiresAt: record.familyExpiresAt,
      })
      .orIgnore()
      .execute();
    await this.families
      .createQueryBuilder()
      .update(RefreshTokenFamilyEntity)
      .set({ familyExpiresAt: record.familyExpiresAt, userId: record.userId })
      .where('"familyId" = :familyId', { familyId: record.familyId })
      .execute();
    await this.repo.insert(this.toEntity(record) as any);
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const res = await this.repo
      .createQueryBuilder()
      .update(RefreshTokenEntity)
      .set({ usedAt: at })
      .where('id = :id', { id })
      .andWhere('"usedAt" IS NULL')
      .execute();
    return (res.affected ?? 0) === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    const now = new Date();
    const rows = await this.repo.find({
      where: { familyId },
      select: { id: true, userId: true, familyExpiresAt: true },
    });
    const ids = rows.map((r) => r.id).sort();
    const userId = rows[0]?.userId ?? null;
    const familyExpiresAt = rows[0]?.familyExpiresAt ?? new Date(now.getTime() + 1);

    await this.repo.manager.transaction(async (m) => {
      if (ids.length > 0) {
        // lock rows in id order to avoid deadlocks
        await m
          .createQueryBuilder(RefreshTokenEntity, 't')
          .setLock('pessimistic_write')
          .where('t.id IN (:...ids)', { ids })
          .orderBy('t.id', 'ASC')
          .getMany();
        await m
          .createQueryBuilder()
          .update(RefreshTokenEntity)
          .set({ revokedAt: now })
          .where({ id: In(ids) })
          .andWhere('"revokedAt" IS NULL')
          .execute();
      }
      // mark family revoked (covers tokens saved after revocation)
      await m.upsert(
        RefreshTokenFamilyEntity,
        { familyId, userId, revokedAt: now, familyExpiresAt },
        ['familyId'],
      );
      await m
        .createQueryBuilder()
        .update(RefreshTokenFamilyEntity)
        .set({ revokedAt: now })
        .where('"familyId" = :familyId', { familyId })
        .andWhere('"revokedAt" IS NULL')
        .execute();
    });
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const row = await this.families.findOne({ where: { familyId } });
    if (row?.revokedAt) return true;
    // also treat any revoked token as revoked family
    const any = await this.repo
      .createQueryBuilder('t')
      .where('t.familyId = :familyId', { familyId })
      .andWhere('t.revokedAt IS NOT NULL')
      .getExists();
    return any;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    const rows = await this.repo.find({ where: { userId }, select: { familyId: true } });
    const familyIds = [...new Set(rows.map((r) => r.familyId))].sort();
    for (const familyId of familyIds) {
      await this.revokeRefreshTokenFamily(familyId);
    }
    // also revoke family rows for user
    await this.families
      .createQueryBuilder()
      .update(RefreshTokenFamilyEntity)
      .set({ revokedAt: new Date() })
      .where('"userId" = :userId', { userId })
      .andWhere('"revokedAt" IS NULL')
      .execute();
  }

  private toRecord(row: RefreshTokenEntity): RefreshTokenRecord {
    return {
      id: row.id,
      familyId: row.familyId,
      userId: row.userId,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      familyExpiresAt: row.familyExpiresAt,
      ...(row.usedAt ? { usedAt: row.usedAt } : {}),
      ...(row.claims ? { claims: row.claims } : {}),
    };
  }

  private toEntity(record: RefreshTokenRecord): RefreshTokenEntity {
    return this.repo.create({
      id: record.id,
      familyId: record.familyId,
      userId: record.userId,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      familyExpiresAt: record.familyExpiresAt,
      usedAt: record.usedAt ?? null,
      claims: ((record.claims as Record<string, unknown> | undefined) ?? null) as any,
      revokedAt: null,
    });
  }
}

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

@Injectable()
export class TypeormMfaStore implements MfaStore {
  /** Store registration order. */
  static readonly orderValue = 40;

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
      .update(MfaEntity)
      .set({ lastUsedStep: step })
      .where('"userId" = :userId', { userId })
      .andWhere('("lastUsedStep" IS NULL OR "lastUsedStep" < :step)', { step })
      .execute();
    return (res.affected ?? 0) === 1;
  }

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

@Injectable()
export class TypeormMagicLinkStore implements MagicLinkStore {
  /** Store registration order. */
  static readonly orderValue = 50;

  constructor(
    @InjectRepository(MagicLinkEntity)
    private readonly repo: Repository<MagicLinkEntity>,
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
    const rows: MagicLinkEntity[] = await this.repo.query(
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

@Injectable()
export class TypeormOidcStateStore implements OidcStateStore {
  /** Store registration order. */
  static readonly orderValue = 70;

  constructor(
    @InjectRepository(OidcStateEntity)
    private readonly repo: Repository<OidcStateEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ oidcStates: this });
  }

  async saveOidcState(transaction: OidcTransaction): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .delete()
      .where('expiresAt <= :now', { now: transaction.createdAt })
      .execute();
    await this.repo.insert({
      state: transaction.state,
      provider: transaction.provider,
      codeVerifier: transaction.codeVerifier,
      nonce: transaction.nonce ?? null,
      redirectTo: transaction.redirectTo ?? null,
      linkToUserId: transaction.link?.userId ?? null,
      // store session id in metadata if needed by handler; keep minimal
      metadata: transaction.link?.sessionId ? { linkSessionId: transaction.link.sessionId } : null,
      createdAt: transaction.createdAt,
      expiresAt: transaction.expiresAt,
    });
  }

  async consumeOidcState(state: string): Promise<OidcTransaction | undefined> {
    const rows: OidcStateEntity[] = await this.repo.query(
      `DELETE FROM "auth_oidc_states" WHERE "state" = $1 RETURNING *`,
      [state],
    );
    const row = rows[0];
    if (!row) return undefined;
    const tx: OidcTransaction = {
      state: row.state,
      provider: row.provider,
      codeVerifier: row.codeVerifier,
      ...(row.nonce ? { nonce: row.nonce } : {}),
      ...(row.redirectTo ? { redirectTo: row.redirectTo } : {}),
      createdAt: new Date(row.createdAt),
      expiresAt: new Date(row.expiresAt),
    };
    if (row.linkToUserId) {
      const meta = (row.metadata ?? {}) as { linkSessionId?: string };
      tx.link = { userId: row.linkToUserId, sessionId: meta.linkSessionId ?? '' };
    }
    return tx;
  }
}

@Injectable()
export class TypeormHandoffStore implements HandoffStore {
  /** Store registration order. */
  static readonly orderValue = 80;

  constructor(
    @InjectRepository(HandoffEntity)
    private readonly repo: Repository<HandoffEntity>,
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
    const rows: HandoffEntity[] = await this.repo.query(
      `DELETE FROM "auth_handoffs" WHERE "id" = $1 RETURNING *`,
      [id],
    );
    const row = rows[0];
    return row ? this.toRecord(row) : undefined;
  }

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

@Injectable()
export class TypeormPasskeyStore implements PasskeyStore {
  /** Store registration order. */
  static readonly orderValue = 90;

  constructor(
    @InjectRepository(PasskeyEntity)
    private readonly passkeys: Repository<PasskeyEntity>,
    @InjectRepository(PasskeyChallengeEntity)
    private readonly challenges: Repository<PasskeyChallengeEntity>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ passkeys: this });
  }

  async savePasskeyChallenge(record: PasskeyChallengeRecord): Promise<void> {
    await this.challenges
      .createQueryBuilder()
      .delete()
      .where('expiresAt <= :now', { now: record.createdAt })
      .execute();
    await this.challenges.insert({
      id: record.id,
      type: record.type,
      userId: record.userId ?? null,
      userHandle: record.userHandle ?? null,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
    });
  }

  async consumePasskeyChallenge(id: string): Promise<PasskeyChallengeRecord | undefined> {
    const rows: PasskeyChallengeEntity[] = await this.challenges.query(
      `DELETE FROM "auth_passkey_challenges" WHERE "id" = $1 RETURNING *`,
      [id],
    );
    const row = rows[0];
    if (!row) return undefined;
    return {
      id: row.id,
      type: row.type as 'registration' | 'authentication',
      ...(row.userId ? { userId: row.userId } : {}),
      ...(row.userHandle ? { userHandle: row.userHandle } : {}),
      createdAt: new Date(row.createdAt),
      expiresAt: new Date(row.expiresAt),
    };
  }

  async savePasskey(record: PasskeyRecord): Promise<void> {
    await this.passkeys.insert({
      id: record.id,
      userId: record.userId,
      userHandle: record.userHandle,
      publicKey: record.publicKey,
      algorithm: record.algorithm,
      counter: record.counter,
      transports: record.transports ?? null,
      createdAt: record.createdAt,
      lastUsedAt: record.lastUsedAt ?? null,
    });
  }

  async getPasskey(id: string): Promise<PasskeyRecord | undefined> {
    const row = await this.passkeys.findOne({ where: { id } });
    return row ? this.toPasskey(row) : undefined;
  }

  async listUserPasskeys(userId: string): Promise<PasskeyRecord[]> {
    const rows = await this.passkeys.find({ where: { userId }, order: { createdAt: 'ASC' } });
    return rows.map((r) => this.toPasskey(r));
  }

  async touchPasskey(id: string, counter: number, usedAt: Date): Promise<boolean> {
    // Conditional atomic update: only move counter up, or keep 0 at 0 for synced passkeys.
    const res = await this.passkeys
      .createQueryBuilder()
      .update(PasskeyEntity)
      .set({ counter, lastUsedAt: usedAt })
      .where('id = :id', { id })
      .andWhere('(counter < :counter OR (counter = 0 AND :counter = 0))', { counter })
      .execute();
    return (res.affected ?? 0) === 1;
  }

  async deletePasskey(id: string, userId: string): Promise<boolean> {
    const res = await this.passkeys.delete({ id, userId });
    return (res.affected ?? 0) > 0;
  }

  private toPasskey(row: PasskeyEntity): PasskeyRecord {
    return {
      id: row.id,
      userId: row.userId,
      userHandle: row.userHandle,
      publicKey: row.publicKey,
      algorithm: row.algorithm,
      counter: Number(row.counter),
      ...(row.transports ? { transports: row.transports } : {}),
      createdAt: new Date(row.createdAt),
      ...(row.lastUsedAt ? { lastUsedAt: new Date(row.lastUsedAt) } : {}),
    };
  }
}

/** All TypeORM auth stores (ordered by `orderValue`). */
export const AUTH_TYPEORM_STORES = [
  TypeormSessionStore,
  TypeormRefreshTokenStore,
  TypeormEmailTokenStore,
  TypeormMfaStore,
  TypeormMagicLinkStore,
  TypeormMagicLinkCodeStore,
  TypeormOidcStateStore,
  TypeormHandoffStore,
  TypeormPasskeyStore,
] as const;
