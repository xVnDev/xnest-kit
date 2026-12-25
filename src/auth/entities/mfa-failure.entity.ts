/**
 * TypeORM entity for failed MFA attempts.
 *
 * Rows are counted inside a rolling window so repeated wrong codes lock an
 * account regardless of which route supplied them.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/rate-limiting.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * One recorded MFA failure, timestamped in epoch milliseconds.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
@Entity({ name: 'auth_mfa_failures' })
@Index(['userId', 'at'])
export class MfaFailureEntity {
  /** Generated identifier of the failure record. */
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Account the guesses were aimed at. */
  @Column({ type: 'uuid' })
  userId!: string;

  /** Epoch milliseconds, as expected by the NestJS MFA store contract. */
  @Column({ type: 'bigint' })
  at!: string;
}
