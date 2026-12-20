import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity({ name: 'auth_magic_link_codes' })
@Index(['key'])
@Index(['email'])
export class AuthMagicLinkCodeEntity {
  @PrimaryColumn({ type: 'varchar', length: 128 })
  id!: string;

  @Column({ type: 'varchar', length: 128 })
  key!: string;

  @Column({ type: 'varchar', length: 128 })
  hash!: string;

  @Column({ type: 'varchar', length: 128 })
  linkId!: string;

  @Column({ type: 'varchar', length: 320 })
  email!: string;

  @Column({ type: 'int', default: 0 })
  attempts!: number;

  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;
}
