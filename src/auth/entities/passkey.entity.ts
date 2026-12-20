/**
 * TypeORM entity for registered WebAuthn credentials.
 *
 * Stores the public key and a monotonic signature counter; a counter that must
 * increase but does not is refused as a possible cloned authenticator.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

import type { PasskeyAlgorithm } from '@nestjs/authentication';

/**
 * A passkey belonging to a local user.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
@Entity({ name: 'auth_passkeys' })
export class PasskeyEntity {
  /** Credential id chosen by the authenticator, encoded as base64url. */
  @PrimaryColumn({ type: 'varchar', length: 256 })
  id!: string;

  /** User this credential signs in. */
  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  /** User handle shared by all of this user's passkeys. */
  @Column({ type: 'varchar', length: 256 })
  userHandle!: string;

  /** Public key used to verify assertions. */
  @Column({ type: 'text' })
  publicKey!: string;

  /** COSE algorithm accepted for this credential. */
  @Column({ type: 'varchar', length: 16 })
  algorithm!: PasskeyAlgorithm;

  /** Signature counter; zero is accepted for synced credentials. */
  @Column({ type: 'int', default: 0 })
  counter!: number;

  /** Transports reported by the authenticator, when available. */
  @Column({ type: 'jsonb', nullable: true })
  transports!: string[] | null;

  /** When the credential was registered. */
  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  /** Last successful sign-in with this passkey. */
  @Column({ type: 'timestamptz', nullable: true })
  lastUsedAt!: Date | null;
}
