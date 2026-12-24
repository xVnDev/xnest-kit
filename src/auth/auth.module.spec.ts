import { HttpClientModule, getHttpClientToken } from '@nestjs/http-client';
import { describe, expect, it } from 'vitest';

import { XNEST_PASSWORD_BREACH_HTTP_CLIENT } from './auth.constants.js';
import { XNestAuthModule } from './auth.module.js';
import { PasswordBreachService } from './services/password-breach.service.js';

describe('XNestAuthModule password breach wiring', () => {
  it('registers the named HTTP client, service, and export when enabled', () => {
    const dynamic = XNestAuthModule.forRoot({
      useTypeormStores: false,
      authentication: {},
      passwordBreach: {
        enabled: true,
        baseUrl: 'https://passwords.example.com',
      },
    });

    expect(dynamic.providers).toContain(PasswordBreachService);
    expect(dynamic.exports).toContain(PasswordBreachService);
    expect(getHttpClientToken(XNEST_PASSWORD_BREACH_HTTP_CLIENT)).toBe(
      'HttpClient:xnest_auth_password_breach',
    );

    const imports = dynamic.imports ?? [];
    expect(
      imports.find((entry: any) => entry?.module === HttpClientModule),
    ).toBeDefined();
  });

  it('omits the HTTP client and service when disabled', () => {
    const dynamic = XNestAuthModule.forRoot({
      useTypeormStores: false,
      authentication: {},
    });

    expect(dynamic.providers).not.toContain(PasswordBreachService);
    expect(dynamic.exports).not.toContain(PasswordBreachService);
    expect(
      (dynamic.imports ?? []).some(
        (entry: any) => entry?.module === HttpClientModule,
      ),
    ).toBe(false);
  });
});
