import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity({ name: 'auth_refresh_token_families' })
export class AuthRefreshTokenFamilyEntity {
  @PrimaryColumn({ type: 'varchar', length: 128 })
  familyId!: string;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  userId!: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;

  @Index()
  @Column({ type: 'timestamptz' })
  familyExpiresAt!: Date;
}
