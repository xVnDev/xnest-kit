import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity({ name: 'auth_passkey_challenges' })
export class AuthPasskeyChallengeEntity {
  @PrimaryColumn({ type: 'varchar', length: 128 })
  id!: string;

  @Column({ type: 'varchar', length: 32 })
  type!: 'registration' | 'authentication';

  @Index()
  @Column({ type: 'uuid', nullable: true })
  userId!: string | null;

  @Column({ type: 'varchar', length: 256, nullable: true })
  userHandle!: string | null;

  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;
}
