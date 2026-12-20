/**
 * Defines the external identity link entity for authentication providers.
 *
 * A user identity connects a local {@link UserEntity} to a provider-specific subject
 * (such as an OIDC `sub`, passkey credential, or magic-link identifier) so multiple
 * sign-in methods can map to the same local account.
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
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { UserEntity } from './user.entity.js';

/**
 * External identity record linked to a local user.
 *
 * The combination of {@link provider} and {@link providerSubject} is unique, which
 * prevents the same external identity from being attached to multiple local users.
 *
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
@Entity({ name: 'user_identities' })
@Index(['provider', 'providerSubject'], { unique: true })
export class UserIdentityEntity {
  /**
   * Primary identifier for this identity link record.
   */
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /**
   * Foreign key referencing the owning local user.
   */
  @Column({ type: 'uuid' })
  userId!: string;

  /**
   * Owning local user relation.
   *
   * Deleting the user cascades to remove linked external identities.
   */
  @ManyToOne(() => UserEntity, (user) => user.identities, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'userId' })
  user!: UserEntity;

  /**
   * Provider name that issued or owns this identity.
   *
   * Examples include `password`, `oidc:google`, `passkey`, or `magic-link`.
   */
  @Column({ type: 'varchar', length: 100 })
  provider!: string;

  /**
   * Provider-specific subject or identifier.
   *
   * This is the stable value used to look up the identity (for example an OIDC `sub`,
   * credential ID, or email-like identifier depending on provider).
   */
  @Column({ type: 'varchar', length: 320 })
  providerSubject!: string;

  /**
   * Non-secret provider profile payload.
   *
   * Stores metadata returned by the provider that may be useful for display or linking,
   * but must not contain secrets such as raw tokens or private keys.
   */
  @Column({ type: 'jsonb', nullable: true })
  profile!: Record<string, unknown> | null;

  /**
   * Timestamp when the identity link was created.
   */
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  /**
   * Timestamp when the identity link was last updated.
   */
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
