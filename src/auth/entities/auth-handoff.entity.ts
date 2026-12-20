import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity({ name: 'auth_handoffs' })
export class AuthHandoffEntity {
  @PrimaryColumn({ type: 'varchar', length: 128 })
  id!: string; // sha256(code)

  @Index()
  @Column({ type: 'uuid' })
  userId!: string;

  @Column({ type: 'varchar', length: 256 })
  codeChallenge!: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  method!: string | null;

  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;
}
