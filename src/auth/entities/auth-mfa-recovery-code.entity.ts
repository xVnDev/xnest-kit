import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity({ name: 'auth_mfa_recovery_codes' })
@Index(['userId'])
export class AuthMfaRecoveryCodeEntity {
  @PrimaryColumn({ type: 'varchar', length: 128 })
  hash!: string;

  @Column({ type: 'uuid' })
  userId!: string;
}
