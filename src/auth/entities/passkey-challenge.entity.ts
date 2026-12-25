/**
 * TypeORM entity for WebAuthn registration and authentication challenges.
 *
 * Challenges are single-use and short-lived, so a captured assertion cannot
 * be replayed; expired rows are removed as new challenges are saved.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * A pending passkey challenge consumed once by the passkey store.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
@Entity({ name: 'auth_passkey_challenges' })
export class PasskeyChallengeEntity {
  /** Challenge id handed to the browser. */
  @PrimaryColumn({ type: 'varchar', length: 128 })
  id!: string;

  /** Whether the challenge registers a credential or authenticates one. */
  @Column({ type: 'varchar', length: 32 })
  type!: 'registration' | 'authentication';

  /** User the challenge was issued for, when known. */
  @Index()
  @Column({ type: 'uuid', nullable: true })
  userId!: string | null;

  /** Stable user handle used by discoverable credentials. */
  @Column({ type: 'varchar', length: 256, nullable: true })
  userHandle!: string | null;

  /** When the challenge was created. */
  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  /** Expiry used by the service and by store cleanup. */
  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;
}
