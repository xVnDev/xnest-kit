/**
 * TypeORM store implementations for every `@nestjs/authentication` storage
 * contract.
 *
 * `AUTH_TYPEORM_STORES` lists the classes in `orderValue` order, so
 * `XNestAuthModule` registers them in a deterministic sequence. Splitting the
 * implementations into files named after their contracts keeps import paths,
 * stack traces and documentation aligned with the NestJS docs.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/providers.md
 */

/** Server-side session store (`sessions`). */
export { TypeormSessionStore } from './session.store.js';
/** Rotating refresh-token store (`refreshTokens`). */
export { TypeormRefreshTokenStore } from './refresh-token.store.js';
/** Email verification and password reset token store (`emailTokens`). */
export { TypeormEmailTokenStore } from './email-token.store.js';
/** TOTP, recovery-code and failure store (`mfa`). */
export { TypeormMfaStore } from './mfa.store.js';
/** Passwordless sign-in link store (`magicLinks`). */
export { TypeormMagicLinkStore } from './magic-link.store.js';
/** Short-lived sign-in code store (`magicLinkCodes`). */
export { TypeormMagicLinkCodeStore } from './magic-link-code.store.js';
/** OIDC login transaction store (`oidcStates`). */
export { TypeormOidcStateStore } from './oidc-state.store.js';
/** Magic-link handoff store (`handoffs`). */
export { TypeormHandoffStore } from './handoff.store.js';
/** WebAuthn credential and challenge store (`passkeys`). */
export { TypeormPasskeyStore } from './passkey.store.js';

import { TypeormEmailTokenStore } from './email-token.store.js';
import { TypeormHandoffStore } from './handoff.store.js';
import { TypeormMagicLinkCodeStore } from './magic-link-code.store.js';
import { TypeormMagicLinkStore } from './magic-link.store.js';
import { TypeormMfaStore } from './mfa.store.js';
import { TypeormOidcStateStore } from './oidc-state.store.js';
import { TypeormPasskeyStore } from './passkey.store.js';
import { TypeormRefreshTokenStore } from './refresh-token.store.js';
import { TypeormSessionStore } from './session.store.js';

/**
 * All TypeORM auth stores, ordered by their static `orderValue`.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
export const AUTH_TYPEORM_STORES = [
  TypeormSessionStore,
  TypeormRefreshTokenStore,
  TypeormEmailTokenStore,
  TypeormMfaStore,
  TypeormMagicLinkStore,
  TypeormMagicLinkCodeStore,
  TypeormOidcStateStore,
  TypeormHandoffStore,
  TypeormPasskeyStore,
] as const;
