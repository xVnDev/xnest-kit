import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity({ name: 'auth_magic_links' })
export class AuthMagicLinkEntity {
  @PrimaryColumn({ type: 'varchar', length: 128 })
  id!: string; // sha256(token + secret)

  @Index()
  @Column({ type: 'varchar', length: 320 })
  email!: string;

  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ type: 'text', nullable: true })
  redirectTo!: string | null;
}
