/**
 * Defines the persisted session record for cookie/session-based authentication.
 *
 * Sessions store a hashed session token identifier plus expiry and activity metadata
 * so the auth system can validate active sessions and enforce inactivity/expiration rules.
 *
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

import type { MfaState } from '@nestjs/authentication';

/**
 * Server-side session state for an authenticated user.
 *
 * The primary key is a hashed session token, not the raw token value, which avoids
 * persisting reusable session secrets in plaintext.
 *
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
@Entity({ name: 'auth_sessions' })
export class SessionEntity {
  /**
   * Hashed session token identifier.
   *
   * This value is derived from the raw session token (SHA-256) and is used as the lookup key.
   */
  @PrimaryColumn({ type: 'varchar', length: 128 })
  id!: string; // sha256(token)

  /**
   * Identifier of the user that owns this session.
   */
  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  /**
   * Timestamp when the session was created.
   */
  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  /**
   * Timestamp when the session expires and can no longer be used.
   */
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  /**
   * Timestamp of the last observed authenticated activity for this session.
   *
   * Used for idle-timeout enforcement and session management UIs.
   */
  @Index()
  @Column({ type: 'timestamptz' })
  lastActiveAt!: Date;

  /**
   * Current multi-factor authentication state for the session.
   *
   * `null` typically means MFA is not pending/required for this session context.
   */
  @Column({ type: 'varchar', length: 16, nullable: true })
  mfa!: MfaState | null;

  /**
   * Optional non-secret metadata associated with the session.
   *
   * Can include contextual information such as client/device details selected by the app.
   */
  @Column({ type: 'jsonb', nullable: true })
  metadata!: Record<string, unknown> | null;
}
