import { UnauthorizedException } from '@nestjs/common';
import type { MagicLinkService } from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';

import { MagicLinkController } from './magic-link.controller.js';

function createController() {
  const create = vi.fn().mockResolvedValue({ expiresAt: new Date() });
  const consume = vi.fn().mockResolvedValue(null);
  const consumeCode = vi.fn().mockResolvedValue(null);
  const handOff = vi.fn().mockResolvedValue(null);
  const service = {
    create,
    consume,
    consumeCode,
    handOff,
  } as unknown as MagicLinkService;

  return {
    controller: new MagicLinkController(service),
    create,
    consume,
    consumeCode,
    handOff,
  };
}

describe('MagicLinkController', () => {
  describe('request', () => {
    it('requests a link without redirect or handoff', async () => {
      const { controller, create } = createController();

      await expect(
        controller.request({ email: 'user@example.com' }),
      ).resolves.toBeUndefined();
      expect(create).toHaveBeenCalledWith('user@example.com', {});
    });

    it('forwards a handoff without state', async () => {
      const { controller, create } = createController();

      await expect(
        controller.request({
          email: 'user@example.com',
          handoff: {
            redirectUri: 'https://app.example.com/callback',
            codeChallenge: 'c'.repeat(43),
          },
        }),
      ).resolves.toBeUndefined();
      expect(create).toHaveBeenCalledWith('user@example.com', {
        handoff: {
          redirectUri: 'https://app.example.com/callback',
          codeChallenge: 'c'.repeat(43),
        },
      });
    });

    it('forwards redirect and handoff with state', async () => {
      const { controller, create } = createController();

      await expect(
        controller.request({
          email: 'user@example.com',
          redirectTo: '/dashboard',
          handoff: {
            redirectUri: 'https://app.example.com/callback',
            codeChallenge: 'c'.repeat(43),
            state: 'xyz',
          },
        }),
      ).resolves.toBeUndefined();
      expect(create).toHaveBeenCalledWith('user@example.com', {
        redirectTo: '/dashboard',
        handoff: {
          redirectUri: 'https://app.example.com/callback',
          codeChallenge: 'c'.repeat(43),
          state: 'xyz',
        },
      });
    });
  });

  describe('consume', () => {
    it('rejects an invalid token', async () => {
      const { controller, consume } = createController();

      await expect(controller.consume({ token: 'bad' })).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(controller.consume({ token: 'bad' })).rejects.toThrow(
        'Invalid or expired link',
      );
      expect(consume).toHaveBeenCalledWith('bad');
    });

    it('returns the redirect path and pending MFA state', async () => {
      const { controller, consume } = createController();
      consume.mockResolvedValueOnce({
        redirectTo: '/dashboard',
        session: { mfa: 'pending' },
      });

      await expect(controller.consume({ token: 'token-1' })).resolves.toEqual({
        redirectTo: '/dashboard',
        mfaRequired: true,
      });
      expect(consume).toHaveBeenCalledWith('token-1');
    });

    it('defaults the redirect path to root and reports verified state', async () => {
      const { controller, consume } = createController();
      consume.mockResolvedValueOnce({ session: { mfa: 'verified' } });

      await expect(controller.consume({ token: 'token-1' })).resolves.toEqual({
        redirectTo: '/',
        mfaRequired: false,
      });
    });
  });

  describe('code', () => {
    it('rejects an invalid code', async () => {
      const { controller, consumeCode } = createController();
      consumeCode.mockResolvedValue(null);

      await expect(
        controller.code({ email: 'user@example.com', code: '000000' }),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        controller.code({ email: 'user@example.com', code: '000000' }),
      ).rejects.toThrow('Invalid or expired code');
      expect(consumeCode).toHaveBeenCalledWith('user@example.com', '000000');
    });

    it('returns the redirect path and pending MFA state', async () => {
      const { controller, consumeCode } = createController();
      consumeCode.mockResolvedValueOnce({
        redirectTo: '/dashboard',
        session: { mfa: 'pending' },
      });

      await expect(
        controller.code({ email: 'user@example.com', code: '123456' }),
      ).resolves.toEqual({
        redirectTo: '/dashboard',
        mfaRequired: true,
      });
      expect(consumeCode).toHaveBeenCalledWith('user@example.com', '123456');
    });

    it('defaults the redirect path to root and reports verified state', async () => {
      const { controller, consumeCode } = createController();
      consumeCode.mockResolvedValueOnce({ session: { mfa: 'verified' } });

      await expect(
        controller.code({ email: 'user@example.com', code: '123456' }),
      ).resolves.toEqual({
        redirectTo: '/',
        mfaRequired: false,
      });
    });
  });

  describe('handOff', () => {
    it('rejects an invalid handoff token', async () => {
      const { controller, handOff } = createController();
      handOff.mockResolvedValue(null);
      const handoff = {
        redirectUri: 'https://app.example.com/callback',
        codeChallenge: 'c'.repeat(43),
        state: 'xyz',
      };

      await expect(
        controller.handOff({ token: 'bad', handoff }),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        controller.handOff({ token: 'bad', handoff }),
      ).rejects.toThrow('Invalid or expired link');
      expect(handOff).toHaveBeenCalledWith('bad', handoff);
    });

    it('returns the client redirect URI', async () => {
      const { controller, handOff } = createController();
      handOff.mockResolvedValueOnce({
        redirectUri: 'https://app.example.com/callback?code=one-time',
      });
      const handoff = {
        redirectUri: 'https://app.example.com/callback',
        codeChallenge: 'c'.repeat(43),
      };

      await expect(
        controller.handOff({ token: 'token-1', handoff }),
      ).resolves.toEqual({
        redirectTo: 'https://app.example.com/callback?code=one-time',
      });
      expect(handOff).toHaveBeenCalledWith('token-1', handoff);
    });
  });
});
