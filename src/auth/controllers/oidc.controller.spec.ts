import type { OidcService } from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';

import { OidcController } from './oidc.controller.js';

function createController() {
  const start = vi.fn().mockResolvedValue({
    url: 'https://provider.example.com/authorize',
    cookies: ['oidc_tx=secret'],
  });
  const finish = vi.fn().mockResolvedValue({
    url: '/dashboard',
    cookies: [],
    mfaRequired: false,
  });
  const service = { start, finish } as unknown as OidcService;

  return {
    controller: new OidcController(service),
    start,
    finish,
  };
}

describe('OidcController', () => {
  it('starts an OIDC login with redirect and link options', async () => {
    const { controller, start } = createController();

    await expect(
      controller.login('google', '/dashboard', 'true'),
    ).resolves.toEqual({
      url: 'https://provider.example.com/authorize',
      cookies: ['oidc_tx=secret'],
    });
    expect(start).toHaveBeenCalledWith('google', {
      redirectTo: '/dashboard',
      link: true,
    });
  });

  it('defaults link to false and allows a missing redirect', async () => {
    const { controller, start } = createController();

    await expect(
      controller.login('github', undefined, 'false'),
    ).resolves.toEqual({
      url: 'https://provider.example.com/authorize',
      cookies: ['oidc_tx=secret'],
    });
    expect(start).toHaveBeenCalledWith('github', {
      redirectTo: undefined,
      link: false,
    });
  });

  it('finishes an OIDC callback with the query parameters', async () => {
    const { controller, finish } = createController();
    const query = { code: 'code-1', state: 'state-1' };

    await expect(controller.callback('google', query)).resolves.toEqual({
      url: '/dashboard',
      cookies: [],
      mfaRequired: false,
    });
    expect(finish).toHaveBeenCalledWith('google', query);
  });
});
