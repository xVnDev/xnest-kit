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

import { AuthUserEntity } from './auth-user.entity.js';

/** External identity linked to a local user (OIDC/passkey/magic-link metadata). */
@Entity({ name: 'auth_user_identities' })
@Index(['provider', 'providerSubject'], { unique: true })
export class AuthUserIdentityEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  userId!: string;

  @ManyToOne(() => AuthUserEntity, (user) => user.identities, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'userId' })
  user!: AuthUserEntity;

  /** Provider name: password, oidc:google, passkey, magic-link, ... */
  @Column({ type: 'varchar', length: 100 })
  provider!: string;

  /** Provider-specific subject/id (OIDC sub, credential id, email). */
  @Column({ type: 'varchar', length: 320 })
  providerSubject!: string;

  /** Provider profile payload (non-secret). */
  @Column({ type: 'jsonb', nullable: true })
  profile!: Record<string, unknown> | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
