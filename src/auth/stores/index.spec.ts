import { describe, expect, it } from 'vitest';

import {
  AUTH_TYPEORM_STORES,
  TypeormEmailTokenStore,
  TypeormHandoffStore,
  TypeormMagicLinkCodeStore,
  TypeormMagicLinkStore,
  TypeormMfaStore,
  TypeormOidcStateStore,
  TypeormPasskeyStore,
  TypeormRefreshTokenStore,
  TypeormSessionStore,
} from './index.js';

describe('auth stores barrel', () => {
  it('exports every store in registration order without duplicates', () => {
    expect(AUTH_TYPEORM_STORES).toEqual([
      TypeormSessionStore,
      TypeormRefreshTokenStore,
      TypeormEmailTokenStore,
      TypeormMfaStore,
      TypeormMagicLinkStore,
      TypeormMagicLinkCodeStore,
      TypeormOidcStateStore,
      TypeormHandoffStore,
      TypeormPasskeyStore,
    ]);
    expect(new Set(AUTH_TYPEORM_STORES).size).toBe(AUTH_TYPEORM_STORES.length);
    for (const Store of AUTH_TYPEORM_STORES) {
      expect(typeof Store).toBe('function');
    }
  });
});
