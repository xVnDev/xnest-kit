import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity({ name: 'auth_refresh_tokens' })
@Index(['userId', 'familyId'])
export class AuthRefreshTokenEntity {
  @PrimaryColumn({ type: 'varchar', length: 128 })
  id!: string; // sha256(token)

  @Index()
  @Column({ type: 'varchar', length: 128 })
  familyId!: string;

  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  @Index()
  @Column({ type: 'timestamptz' })
  familyExpiresAt!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  usedAt!: Date | null;

  @Column({ type: 'jsonb', nullable: true })
  claims!: Record<string, unknown> | null;

  @Index()
  @Column({ type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;
}
