/**
 * Defines the persisted refresh token record used by rotating token-based sessions.
 *
 * Refresh tokens are stored as hashed identifiers and grouped into families so the
 * auth system can detect replay/reuse and revoke compromised token lineages.
 *
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * Stored refresh token state for a token rotation family.
 *
 * Each row represents one issued refresh token. Rotation creates a new row in the
 * same family, while revocation/reuse handling can invalidate related tokens.
 *
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
@Entity({ name: 'auth_refresh_tokens' })
@Index(['userId', 'familyId'])
export class RefreshTokenEntity {
  /**
   * Hashed refresh token identifier.
   *
   * This is the SHA-256 hash of the presented refresh token and is used for lookup.
   */
  @PrimaryColumn({ type: 'varchar', length: 128 })
  id!: string; // sha256(token)

  /**
   * Identifier of the rotation family this token belongs to.
   *
   * All rotated descendants of an original refresh token share the same family ID.
   */
  @Index()
  @Column({ type: 'varchar', length: 128 })
  familyId!: string;

  /**
   * Identifier of the user that owns this refresh token.
   */
  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  /**
   * Timestamp when this refresh token was issued.
   */
  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  /**
   * Timestamp when this specific refresh token expires.
   */
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  /**
   * Absolute expiration timestamp for the entire token family.
   *
   * Even if individual tokens rotate, the family cannot be extended past this limit.
   */
  @Index()
  @Column({ type: 'timestamptz' })
  familyExpiresAt!: Date;

  /**
   * Timestamp when this token was successfully used for rotation.
   *
   * A non-null value helps detect replay of an already-rotated token.
   */
  @Column({ type: 'timestamptz', nullable: true })
  usedAt!: Date | null;

  /**
   * Optional claims payload associated with the token issuance context.
   *
   * Stored as JSONB for implementation-specific metadata needed during refresh flows.
   */
  @Column({ type: 'jsonb', nullable: true })
  claims!: Record<string, unknown> | null;

  /**
   * Timestamp when this token was revoked.
   *
   * Revoked tokens must not be accepted for refresh operations.
   */
  @Index()
  @Column({ type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;
}
