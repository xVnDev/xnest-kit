import { describe, expect, it, vi } from 'vitest';

vi.mock('./auth.options.js', () => ({
  resolveConfig: () => () => ({
    authentication: {
      session: {},
      accessToken: { key: '0123456789abcdef0123456789abcdef' },
    },
    authorization: { enabled: true },
    useTypeormStores: false,
    routePrefix: 'auth',
    enableControllers: false,
    enableApiKeyProvider: false,
  }),
}));

import { XNestAuthModule } from './auth.module.js';
import { JwtBearerAuthProvider } from './providers/jwt-bearer.provider.js';
import { SessionCookieAuthProvider } from './providers/session-cookie.provider.js';

describe('XNestAuthModule provider inference fallback', () => {
  it('infers providers from authentication options when resolved flags are absent', () => {
    const dynamic = XNestAuthModule.forRoot();

    expect(dynamic.providers).toContain(SessionCookieAuthProvider);
    expect(dynamic.providers).toContain(JwtBearerAuthProvider);
    expect(dynamic.controllers).toEqual([]);
  });
});
