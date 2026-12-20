/**
 * TypeORM entity for magic-link handoffs to token-based clients.
 *
 * A handoff carries a PKCE code challenge so an emailed link can sign a native
 * app in without relying on the browser's session cookie.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * A pending handoff code, keyed by the SHA-256 hash of the code.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
@Entity({ name: 'auth_handoffs' })
export class HandoffEntity {
  /** SHA-256 hash of the one-time handoff code. */
  @PrimaryColumn({ type: 'varchar', length: 128 })
  id!: string;

  /** User whose sign-in is being handed to the client. */
  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  /** PKCE challenge the client must prove with its code verifier. */
  @Column({ type: 'varchar', length: 256 })
  codeChallenge!: string;

  /** Optional first-factor method recorded for the sign-in event. */
  @Column({ type: 'varchar', length: 64, nullable: true })
  method!: string | null;

  /** When the code was created. */
  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  /** Expiry used by the service and by store cleanup. */
  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;
}
