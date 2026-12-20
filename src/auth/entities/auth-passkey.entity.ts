import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

import type { PasskeyAlgorithm } from '@nestjs/authentication';

@Entity({ name: 'auth_passkeys' })
export class AuthPasskeyEntity {
  @PrimaryColumn({ type: 'varchar', length: 256 })
  id!: string; // credential id (base64url)

  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  @Column({ type: 'varchar', length: 256 })
  userHandle!: string;

  @Column({ type: 'text' })
  publicKey!: string;

  @Column({ type: 'varchar', length: 16 })
  algorithm!: PasskeyAlgorithm;

  @Column({ type: 'int', default: 0 })
  counter!: number;

  @Column({ type: 'jsonb', nullable: true })
  transports!: string[] | null;

  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  lastUsedAt!: Date | null;
}
