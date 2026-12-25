/**
 * TypeORM entity for pending passwordless sign-in links.
 *
 * The row stores a hash of the token combined with the requesting browser's
 * transaction secret, so a forwarded or logged link cannot be replayed.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * A single-use magic link consumed by the NestJS authentication magic-link store.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
@Entity({ name: 'auth_magic_links' })
export class MagicLinkEntity {
  /** SHA-256 hash of the token and browser secret; the token is only in the email. */
  @PrimaryColumn({ type: 'varchar', length: 128 })
  id!: string;

  /** Address the link was sent to, compared again after the account is resolved. */
  @Index()
  @Column({ type: 'varchar', length: 320 })
  email!: string;

  /** When the link was created. */
  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  /** Expiry used by the service and by store cleanup. */
  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  /** Relative path the web app returns to after consuming the link. */
  @Column({ type: 'text', nullable: true })
  redirectTo!: string | null;
}
