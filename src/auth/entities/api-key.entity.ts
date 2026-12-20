/**
 * Defines the persisted API key record used for token-based API authentication.
 *
 * The entity stores only a hash of the API key secret so the plaintext key can be
 * shown once at creation time and never persisted in recoverable form.
 *
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';

import { UserEntity } from './user.entity.js';

/**
 * API key record for authenticating requests on behalf of a user.
 *
 * Each row represents one issued key, including its hash, optional expiry, and
 * revocation timestamp. The owning user relation enables key lifecycle management.
 *
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/authorization.md
 */
@Entity({ name: 'auth_api_keys' })
export class ApiKeyEntity {
  /**
   * Public API key identifier embedded in the presented token.
   *
   * This ID is safe to store and index; it is paired with a secret that is only hashed.
   */
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id!: string;

  /**
   * Foreign key of the user that owns this API key.
   */
  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  /**
   * Owning user relation.
   *
   * Deleting the user cascades to remove their API keys.
   */
  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: UserEntity;

  /**
   * SHA-256 hash (base64url) of the full API key secret.
   *
   * The plaintext key is never stored; authentication compares against this hash.
   */
  @Column({ type: 'varchar', length: 128 })
  hash!: string;

  /**
   * Optional human-readable label for the key.
   *
   * Useful for identifying keys in admin UIs or audit logs.
   */
  @Column({ type: 'varchar', length: 200, nullable: true })
  name!: string | null;

  /**
   * Expiration timestamp for the key.
   *
   * When set and in the past, the key must be treated as invalid.
   */
  @Column({ type: 'timestamptz', nullable: true })
  expiresAt!: Date | null;

  /**
   * Revocation timestamp for the key.
   *
   * A non-null value means the key was intentionally invalidated before expiry.
   */
  @Column({ type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;

  /**
   * Timestamp when the API key record was created.
   */
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
