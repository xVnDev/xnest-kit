/**
 * Barrel exports and aggregate entity list for the authentication persistence model.
 *
 * This module re-exports every TypeORM entity used by the built-in xnest-kit auth
 * stores and provides a single array that can be passed to TypeORM/NestJS data
 * registration when wiring the auth database schema.
 *
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/security/authentication.md
 */

/**
 * Re-exports the individual auth entity classes so consumers can import them from
 * the entities directory entry point.
 *
 * @see https://docs.nestjs.com/data/typeorm.md
 */
export * from './user.entity.js';
export * from './user-identity.entity.js';
export * from './api-key.entity.js';
export * from './session.entity.js';
export * from './refresh-token.entity.js';
export * from './refresh-token-family.entity.js';
export * from './email-token.entity.js';
export * from './magic-link.entity.js';
export * from './magic-link-code.entity.js';
export * from './oidc-state.entity.js';
export * from './handoff.entity.js';
export * from './passkey.entity.js';
export * from './passkey-challenge.entity.js';
export * from './mfa.entity.js';
export * from './mfa-recovery-code.entity.js';
export * from './mfa-failure.entity.js';

import { EmailTokenEntity } from './email-token.entity.js';
import { HandoffEntity } from './handoff.entity.js';
import { MagicLinkCodeEntity } from './magic-link-code.entity.js';
import { MagicLinkEntity } from './magic-link.entity.js';
import { MfaEntity } from './mfa.entity.js';
import { MfaFailureEntity } from './mfa-failure.entity.js';
import { MfaRecoveryCodeEntity } from './mfa-recovery-code.entity.js';
import { OidcStateEntity } from './oidc-state.entity.js';
import { PasskeyChallengeEntity } from './passkey-challenge.entity.js';
import { PasskeyEntity } from './passkey.entity.js';
import { RefreshTokenEntity } from './refresh-token.entity.js';
import { RefreshTokenFamilyEntity } from './refresh-token-family.entity.js';
import { SessionEntity } from './session.entity.js';
import { ApiKeyEntity } from './api-key.entity.js';
import { UserIdentityEntity } from './user-identity.entity.js';
import { UserEntity } from './user.entity.js';

/**
 * Ordered collection of all TypeORM entity classes required by xnest-kit auth stores.
 *
 * Register this array with the TypeORM module/entity configuration so the auth
 * tables (users, sessions, tokens, MFA, passkeys, etc.) are available at runtime.
 *
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
export const AUTH_TYPEORM_ENTITIES = [
  UserEntity,
  ApiKeyEntity,
  UserIdentityEntity,
  SessionEntity,
  RefreshTokenEntity,
  RefreshTokenFamilyEntity,
  EmailTokenEntity,
  MagicLinkEntity,
  MagicLinkCodeEntity,
  OidcStateEntity,
  HandoffEntity,
  PasskeyEntity,
  PasskeyChallengeEntity,
  MfaEntity,
  MfaRecoveryCodeEntity,
  MfaFailureEntity,
] as const;
