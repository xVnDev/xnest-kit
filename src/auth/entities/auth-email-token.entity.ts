import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

import type { EmailTokenPurpose } from '@nestjs/authentication';

@Entity({ name: 'auth_email_tokens' })
@Index(['userId', 'purpose'])
export class AuthEmailTokenEntity {
  @PrimaryColumn({ type: 'varchar', length: 128 })
  id!: string; // sha256(token)

  @Column({ type: 'varchar', length: 32 })
  purpose!: EmailTokenPurpose;

  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  @Column({ type: 'varchar', length: 320 })
  email!: string;

  @Column({ type: 'varchar', length: 128, nullable: true })
  fingerprint!: string | null;

  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;
}
