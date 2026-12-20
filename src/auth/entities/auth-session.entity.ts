import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

import type { MfaState } from '@nestjs/authentication';

@Entity({ name: 'auth_sessions' })
export class AuthSessionEntity {
  @PrimaryColumn({ type: 'varchar', length: 128 })
  id!: string; // sha256(token)

  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  @Index()
  @Column({ type: 'timestamptz' })
  lastActiveAt!: Date;

  @Column({ type: 'varchar', length: 16, nullable: true })
  mfa!: MfaState | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata!: Record<string, unknown> | null;
}
