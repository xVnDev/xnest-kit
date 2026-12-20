import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity({ name: 'auth_oidc_states' })
export class AuthOidcStateEntity {
  @PrimaryColumn({ type: 'varchar', length: 128 })
  state!: string;

  @Column({ type: 'varchar', length: 100 })
  provider!: string;

  @Column({ type: 'varchar', length: 256 })
  codeVerifier!: string;

  @Column({ type: 'varchar', length: 256, nullable: true })
  nonce!: string | null;

  @Column({ type: 'text', nullable: true })
  redirectTo!: string | null;

  @Column({ type: 'varchar', length: 128, nullable: true })
  linkToUserId!: string | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata!: Record<string, unknown> | null;

  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;
}
