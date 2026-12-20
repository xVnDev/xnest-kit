import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'auth_mfa_failures' })
@Index(['userId', 'at'])
export class AuthMfaFailureEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  userId!: string;

  /** Epoch ms, as MfaStore expects. */
  @Column({ type: 'bigint' })
  at!: string;
}
