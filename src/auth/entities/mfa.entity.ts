/**
 * TypeORM entity for a user's TOTP authenticator.
 *
 * The shared secret is encrypted before it reaches this table, as required by
 * the NestJS authentication MFA store contract; a replacement secret can be
 * staged without disabling the current one until it is confirmed.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Encrypted TOTP authenticator state, keyed by user id.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
@Entity({ name: 'auth_mfa' })
export class MfaEntity {
  /** Owning user; one authenticator per account. */
  @PrimaryColumn({ type: 'uuid' })
  userId!: string;

  /** Encrypted shared secret used to verify TOTP codes. */
  @Column({ type: 'text' })
  secret!: string;

  /** Whether a code from this authenticator has confirmed the enrollment. */
  @Column({ type: 'boolean', default: false })
  confirmed!: boolean;

  /** Encrypted replacement secret staged by a replace flow. */
  @Column({ type: 'text', nullable: true })
  pendingSecret!: string | null;

  /** Highest TOTP time step already used, to make each code single-use. */
  @Column({ type: 'int', nullable: true })
  lastUsedStep!: number | null;
}
