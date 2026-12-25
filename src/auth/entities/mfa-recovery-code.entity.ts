/**
 * TypeORM entity for hashed MFA recovery codes.
 *
 * Only a slow hash of each code is stored, salted with the user id, so a copy
 * of the database does not reveal usable codes. Each code works once.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/encryption-and-hashing.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * A single-use recovery code hash belonging to one user.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
@Entity({ name: 'auth_mfa_recovery_codes' })
@Index(['userId'])
export class MfaRecoveryCodeEntity {
  /** Hash of the recovery code; deleting the row consumes the code. */
  @PrimaryColumn({ type: 'varchar', length: 128 })
  hash!: string;

  /** Account that owns the recovery code. */
  @Column({ type: 'uuid' })
  userId!: string;
}
