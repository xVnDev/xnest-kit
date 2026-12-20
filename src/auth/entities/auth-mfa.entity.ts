import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'auth_mfa' })
export class AuthMfaEntity {
  @PrimaryColumn({ type: 'uuid' })
  userId!: string;

  @Column({ type: 'text' })
  secret!: string;

  @Column({ type: 'boolean', default: false })
  confirmed!: boolean;

  @Column({ type: 'text', nullable: true })
  pendingSecret!: string | null;

  @Column({ type: 'int', nullable: true })
  lastUsedStep!: number | null;
}
