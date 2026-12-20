/**
 * Defines the primary local user record used by xnest-kit authentication flows.
 *
 * This TypeORM entity stores the core identity and account state that other auth
 * records (sessions, identities, API keys, tokens) reference as the owning user.
 *
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { UserIdentityEntity } from './user-identity.entity.js';

/**
 * Application user persisted for local and federated authentication flows.
 *
 * The record holds canonical account fields such as email, password hash,
 * role assignments, and activation state. External provider identities are linked
 * through {@link UserIdentityEntity} rows.
 *
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/authorization.md
 */
@Entity({ name: 'users' })
export class UserEntity {
  /**
   * Primary identifier for the user.
   *
   * Generated as a UUID and used as the foreign-key target for auth records.
   */
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /**
   * Unique normalized email address for the account.
   *
   * Used for credential login, account lookup, and email-based auth flows.
   */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 320 })
  email!: string;

  /**
   * Whether the user has proven control of {@link email}.
   *
   * Email verification flows update this flag after a valid token/code is consumed.
   */
  @Column({ type: 'boolean', default: false })
  emailVerified!: boolean;

  /**
   * Stored password hash for password-based sign-in.
   *
   * This is `null` for passwordless-only accounts (for example passkey or magic-link users).
   */
  @Column({ type: 'varchar', length: 255, nullable: true })
  passwordHash!: string | null;

  /**
   * Simple role list used by authorization checks.
   *
   * Roles are stored as JSONB for lightweight role-based access control without a join table.
   */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  roles!: string[];

  /**
   * Optional human-readable display name.
   *
   * This is informational only and is not used as an authentication identifier.
   */
  @Column({ type: 'varchar', length: 200, nullable: true })
  name!: string | null;

  /**
   * Whether the account is allowed to authenticate.
   *
   * Disabled accounts can be retained for audit/history while blocking new sign-ins.
   */
  @Column({ type: 'boolean', default: true })
  isActive!: boolean;

  /**
   * External identities linked to this local user.
   *
   * Includes provider-specific identities such as OIDC, passkeys, or magic-link metadata.
   */
  @OneToMany(() => UserIdentityEntity, (identity) => identity.user)
  identities!: UserIdentityEntity[];

  /**
   * Timestamp when the user record was created.
   */
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  /**
   * Timestamp when the user record was last updated.
   */
  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
