/**
 * Defines the refresh-token family entity used to track rotation lineage state.
 *
 * Family-level records allow the auth system to revoke or expire an entire chain of
 * rotated refresh tokens as a single unit when reuse or compromise is detected.
 *
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * Family-level state for a chain of rotated refresh tokens.
 *
 * Individual refresh tokens reference a family by ID; this record stores shared
 * lifecycle information such as family-wide revocation and absolute expiry.
 *
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
@Entity({ name: 'auth_refresh_token_families' })
export class RefreshTokenFamilyEntity {
  /**
   * Identifier shared by all refresh tokens in the same rotation family.
   */
  @PrimaryColumn({ type: 'varchar', length: 128 })
  familyId!: string;

  /**
   * Identifier of the user associated with the family, when known.
   *
   * Nullable to support implementation-specific flows where user binding may be resolved later.
   */
  @Index()
  @Column({ type: 'uuid', nullable: true })
  userId!: string | null;

  /**
   * Timestamp when the entire family was revoked.
   *
   * A non-null value invalidates all tokens in the family.
   */
  @Column({ type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;

  /**
   * Absolute expiration timestamp for the family.
   *
   * This cap prevents indefinite token rotation beyond the configured maximum lifetime.
   */
  @Index()
  @Column({ type: 'timestamptz' })
  familyExpiresAt!: Date;
}
