export { TypeormSessionStore } from './session.store.js';
export { TypeormRefreshTokenStore } from './refresh-token.store.js';
export { TypeormEmailTokenStore } from './email-token.store.js';
export { TypeormMfaStore } from './mfa.store.js';
export { TypeormMagicLinkStore } from './magic-link.store.js';
export { TypeormMagicLinkCodeStore } from './magic-link-code.store.js';
export { TypeormOidcStateStore } from './oidc-state.store.js';
export { TypeormHandoffStore } from './handoff.store.js';
export { TypeormPasskeyStore } from './passkey.store.js';

import { TypeormSessionStore } from './session.store.js';
import { TypeormRefreshTokenStore } from './refresh-token.store.js';
import { TypeormEmailTokenStore } from './email-token.store.js';
import { TypeormMfaStore } from './mfa.store.js';
import { TypeormMagicLinkStore } from './magic-link.store.js';
import { TypeormMagicLinkCodeStore } from './magic-link-code.store.js';
import { TypeormOidcStateStore } from './oidc-state.store.js';
import { TypeormHandoffStore } from './handoff.store.js';
import { TypeormPasskeyStore } from './passkey.store.js';

/** All TypeORM auth stores (ordered by `orderValue`). */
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
