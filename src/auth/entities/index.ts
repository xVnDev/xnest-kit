export * from './auth-user.entity.js';
export * from './auth-user-identity.entity.js';
export * from './auth-session.entity.js';
export * from './auth-refresh-token.entity.js';
export * from './auth-refresh-token-family.entity.js';
export * from './auth-email-token.entity.js';
export * from './auth-magic-link.entity.js';
export * from './auth-magic-link-code.entity.js';
export * from './auth-oidc-state.entity.js';
export * from './auth-handoff.entity.js';
export * from './auth-passkey.entity.js';
export * from './auth-passkey-challenge.entity.js';
export * from './auth-mfa.entity.js';
export * from './auth-mfa-recovery-code.entity.js';
export * from './auth-mfa-failure.entity.js';

import { AuthEmailTokenEntity } from './auth-email-token.entity.js';
import { AuthHandoffEntity } from './auth-handoff.entity.js';
import { AuthMagicLinkCodeEntity } from './auth-magic-link-code.entity.js';
import { AuthMagicLinkEntity } from './auth-magic-link.entity.js';
import { AuthMfaEntity } from './auth-mfa.entity.js';
import { AuthMfaFailureEntity } from './auth-mfa-failure.entity.js';
import { AuthMfaRecoveryCodeEntity } from './auth-mfa-recovery-code.entity.js';
import { AuthOidcStateEntity } from './auth-oidc-state.entity.js';
import { AuthPasskeyChallengeEntity } from './auth-passkey-challenge.entity.js';
import { AuthPasskeyEntity } from './auth-passkey.entity.js';
import { AuthRefreshTokenEntity } from './auth-refresh-token.entity.js';
import { AuthRefreshTokenFamilyEntity } from './auth-refresh-token-family.entity.js';
import { AuthSessionEntity } from './auth-session.entity.js';
import { AuthUserIdentityEntity } from './auth-user-identity.entity.js';
import { AuthUserEntity } from './auth-user.entity.js';

/** All TypeORM entities required by xnest-kit auth stores. */
export const AUTH_TYPEORM_ENTITIES = [
  AuthUserEntity,
  AuthUserIdentityEntity,
  AuthSessionEntity,
  AuthRefreshTokenEntity,
  AuthRefreshTokenFamilyEntity,
  AuthEmailTokenEntity,
  AuthMagicLinkEntity,
  AuthMagicLinkCodeEntity,
  AuthOidcStateEntity,
  AuthHandoffEntity,
  AuthPasskeyEntity,
  AuthPasskeyChallengeEntity,
  AuthMfaEntity,
  AuthMfaRecoveryCodeEntity,
  AuthMfaFailureEntity,
] as const;
