/**
 * TypeORM entity for single-use email verification and password reset tokens.
 *
 * Stores token hashes (never the tokens themselves) together with the user,
 * address and purpose so a link only works for the address it was sent to.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

import type { EmailTokenPurpose } from '@nestjs/authentication';

/**
 * A pending email token consumed by the NestJS authentication email store.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
@Entity({ name: 'auth_email_tokens' })
@Index(['userId', 'purpose'])
export class EmailTokenEntity {
  /** SHA-256 hash of the token in the link; the plaintext is only in the email. */
  @PrimaryColumn({ type: 'varchar', length: 128 })
  id!: string;

  /** Which flow issued the token: email verification or password reset. */
  @Column({ type: 'varchar', length: 32 })
  purpose!: EmailTokenPurpose;

  /** User the link belongs to; the link verifies nothing for another user. */
  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  /** Address at send time; changing the address invalidates the link. */
  @Column({ type: 'varchar', length: 320 })
  email!: string;

  /** Additional binding (for example a password hash) that must still match. */
  @Column({ type: 'varchar', length: 128, nullable: true })
  fingerprint!: string | null;

  /** When the token was created. */
  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  /** Expiry used both by the service and by store cleanup. */
  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;
}
