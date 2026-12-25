/**
 * TypeORM entity for the short sign-in codes emailed alongside magic links.
 *
 * Codes are stored hashed and bound to the browser's transaction secret, with
 * an attempt counter so a limited number of wrong guesses locks one code.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * One emailed sign-in code and its guess counter.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
@Entity({ name: 'auth_magic_link_codes' })
@Index(['key'])
@Index(['email'])
export class MagicLinkCodeEntity {
  /** Primary key of the code record. */
  @PrimaryColumn({ type: 'varchar', length: 128 })
  id!: string;

  /** Lookup key derived from the normalized address and browser secret. */
  @Column({ type: 'varchar', length: 128 })
  key!: string;

  /** Hash of the code; the digits only exist in the email. */
  @Column({ type: 'varchar', length: 128 })
  hash!: string;

  /** Id of the magic link that shares this email, so either spends the other. */
  @Column({ type: 'varchar', length: 128 })
  linkId!: string;

  /** Address the code was sent to, used to cap pending codes per address. */
  @Column({ type: 'varchar', length: 320 })
  email!: string;

  /** Number of guesses made so far; the store increments this atomically. */
  @Column({ type: 'int', default: 0 })
  attempts!: number;

  /** When the code was created. */
  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  /** Expiry used by the service and by store cleanup. */
  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;
}
