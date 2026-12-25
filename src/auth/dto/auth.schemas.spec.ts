import { describe, expect, it } from 'vitest';

import {
  confirmMfaSchema,
  createApiKeySchema,
  emailSchema,
  handoffRequestSchema,
  handoffSchema,
  magicLinkRequestSchema,
  mfaCodeSchema,
  refreshSchema,
  resetPasswordSchema,
  signInCodeSchema,
  signInSchema,
  signUpSchema,
  tokenSchema,
} from './auth.schemas.js';

const codeChallenge = 'a'.repeat(43);

describe('auth request schemas', () => {
  describe('emailSchema', () => {
    it('accepts a valid email', () => {
      expect(emailSchema.safeParse({ email: 'user@example.com' }).success).toBe(
        true,
      );
    });

    it('rejects malformed and missing emails', () => {
      expect(emailSchema.safeParse({ email: 'not-an-email' }).success).toBe(
        false,
      );
      expect(emailSchema.safeParse({}).success).toBe(false);
    });
  });

  describe('signUpSchema', () => {
    it('accepts valid sign-up data with and without a name', () => {
      expect(
        signUpSchema.safeParse({
          email: 'user@example.com',
          password: '123456789012',
        }).success,
      ).toBe(true);
      expect(
        signUpSchema.safeParse({
          email: 'user@example.com',
          password: '123456789012',
          name: 'User',
        }).success,
      ).toBe(true);
    });

    it('rejects short or long passwords, bad emails and invalid names', () => {
      expect(
        signUpSchema.safeParse({
          email: 'user@example.com',
          password: 'too-short',
        }).success,
      ).toBe(false);
      expect(
        signUpSchema.safeParse({
          email: 'user@example.com',
          password: 'a'.repeat(129),
        }).success,
      ).toBe(false);
      expect(
        signUpSchema.safeParse({
          email: 'bad',
          password: '123456789012',
        }).success,
      ).toBe(false);
      expect(
        signUpSchema.safeParse({
          email: 'user@example.com',
          password: '123456789012',
          name: '',
        }).success,
      ).toBe(false);
      expect(
        signUpSchema.safeParse({
          email: 'user@example.com',
          password: '123456789012',
          name: 'a'.repeat(201),
        }).success,
      ).toBe(false);
    });
  });

  describe('signInSchema', () => {
    it('accepts email and password', () => {
      expect(
        signInSchema.safeParse({
          email: 'user@example.com',
          password: 'anything',
        }).success,
      ).toBe(true);
    });

    it('rejects malformed credentials', () => {
      expect(
        signInSchema.safeParse({ email: 'bad', password: 'anything' }).success,
      ).toBe(false);
      expect(
        signInSchema.safeParse({ email: 'user@example.com' }).success,
      ).toBe(false);
    });
  });

  describe('tokenSchema', () => {
    it('accepts a non-empty token', () => {
      expect(tokenSchema.safeParse({ token: 'abc' }).success).toBe(true);
    });

    it('rejects an empty or missing token', () => {
      expect(tokenSchema.safeParse({ token: '' }).success).toBe(false);
      expect(tokenSchema.safeParse({}).success).toBe(false);
    });
  });

  describe('resetPasswordSchema', () => {
    it('accepts valid reset data with optional sign-in', () => {
      expect(
        resetPasswordSchema.safeParse({
          token: 'abc',
          password: '123456789012',
        }).success,
      ).toBe(true);
      expect(
        resetPasswordSchema.safeParse({
          token: 'abc',
          password: '123456789012',
          signIn: true,
        }).success,
      ).toBe(true);
    });

    it('rejects invalid tokens, passwords and sign-in flags', () => {
      expect(
        resetPasswordSchema.safeParse({
          token: '',
          password: '123456789012',
        }).success,
      ).toBe(false);
      expect(
        resetPasswordSchema.safeParse({
          token: 'abc',
          password: 'short',
        }).success,
      ).toBe(false);
      expect(
        resetPasswordSchema.safeParse({
          token: 'abc',
          password: 'a'.repeat(129),
        }).success,
      ).toBe(false);
      expect(
        resetPasswordSchema.safeParse({
          token: 'abc',
          password: '123456789012',
          signIn: 'yes',
        }).success,
      ).toBe(false);
    });
  });

  describe('refreshSchema', () => {
    it('accepts a non-empty refresh token', () => {
      expect(
        refreshSchema.safeParse({ refreshToken: 'refresh-token' }).success,
      ).toBe(true);
    });

    it('rejects an empty refresh token', () => {
      expect(refreshSchema.safeParse({ refreshToken: '' }).success).toBe(false);
    });
  });

  describe('mfaCodeSchema', () => {
    it('accepts a TOTP code, a recovery code, both, or neither', () => {
      expect(mfaCodeSchema.safeParse({ code: '123456' }).success).toBe(true);
      expect(
        mfaCodeSchema.safeParse({ recoveryCode: 'recovery' }).success,
      ).toBe(true);
      expect(
        mfaCodeSchema.safeParse({ code: '123456', recoveryCode: 'recovery' })
          .success,
      ).toBe(true);
      expect(mfaCodeSchema.safeParse({}).success).toBe(true);
    });

    it('rejects empty values', () => {
      expect(mfaCodeSchema.safeParse({ code: '' }).success).toBe(false);
      expect(mfaCodeSchema.safeParse({ recoveryCode: '' }).success).toBe(false);
    });
  });

  describe('confirmMfaSchema', () => {
    it('accepts a non-empty code', () => {
      expect(confirmMfaSchema.safeParse({ code: '123456' }).success).toBe(true);
    });

    it('rejects an empty or missing code', () => {
      expect(confirmMfaSchema.safeParse({ code: '' }).success).toBe(false);
      expect(confirmMfaSchema.safeParse({}).success).toBe(false);
    });
  });

  describe('createApiKeySchema', () => {
    it('accepts defaults and valid optional fields', () => {
      expect(createApiKeySchema.safeParse({}).success).toBe(true);
      expect(
        createApiKeySchema.safeParse({ name: 'CI key', expiresInDays: 30 })
          .success,
      ).toBe(true);
    });

    it('rejects invalid names and expiry ranges', () => {
      expect(createApiKeySchema.safeParse({ name: '' }).success).toBe(false);
      expect(
        createApiKeySchema.safeParse({ name: 'a'.repeat(201) }).success,
      ).toBe(false);
      expect(createApiKeySchema.safeParse({ expiresInDays: 0 }).success).toBe(
        false,
      );
      expect(createApiKeySchema.safeParse({ expiresInDays: 1.5 }).success).toBe(
        false,
      );
      expect(
        createApiKeySchema.safeParse({ expiresInDays: 3651 }).success,
      ).toBe(false);
      expect(createApiKeySchema.safeParse({ expiresInDays: -1 }).success).toBe(
        false,
      );
    });
  });

  describe('handoffRequestSchema', () => {
    it('accepts a 43-character PKCE challenge with optional state', () => {
      expect(
        handoffRequestSchema.safeParse({
          redirectUri: 'https://app.example.com/callback',
          codeChallenge,
        }).success,
      ).toBe(true);
      expect(
        handoffRequestSchema.safeParse({
          redirectUri: 'https://app.example.com/callback',
          codeChallenge,
          state: 'state',
        }).success,
      ).toBe(true);
      expect(
        handoffRequestSchema.safeParse({
          redirectUri: 'https://app.example.com/callback',
          codeChallenge,
          state: '',
        }).success,
      ).toBe(true);
    });

    it('rejects invalid redirects, challenges and state lengths', () => {
      expect(
        handoffRequestSchema.safeParse({
          redirectUri: '',
          codeChallenge,
        }).success,
      ).toBe(false);
      expect(
        handoffRequestSchema.safeParse({
          redirectUri: 'https://app.example.com/callback',
          codeChallenge: 'too-short',
        }).success,
      ).toBe(false);
      expect(
        handoffRequestSchema.safeParse({
          redirectUri: 'https://app.example.com/callback',
          codeChallenge,
          state: 'a'.repeat(513),
        }).success,
      ).toBe(false);
    });
  });

  describe('magicLinkRequestSchema', () => {
    it('accepts an email with optional redirect and handoff', () => {
      expect(
        magicLinkRequestSchema.safeParse({ email: 'user@example.com' }).success,
      ).toBe(true);
      expect(
        magicLinkRequestSchema.safeParse({
          email: 'user@example.com',
          redirectTo: '/dashboard',
          handoff: {
            redirectUri: 'https://app.example.com/callback',
            codeChallenge,
            state: 'state',
          },
        }).success,
      ).toBe(true);
    });

    it('rejects invalid emails and handoff payloads', () => {
      expect(magicLinkRequestSchema.safeParse({ email: 'bad' }).success).toBe(
        false,
      );
      expect(
        magicLinkRequestSchema.safeParse({
          email: 'user@example.com',
          handoff: {
            redirectUri: 'https://app.example.com/callback',
            codeChallenge: 'bad',
          },
        }).success,
      ).toBe(false);
    });
  });

  describe('signInCodeSchema', () => {
    it('accepts an email and non-empty code', () => {
      expect(
        signInCodeSchema.safeParse({
          email: 'user@example.com',
          code: '123456',
        }).success,
      ).toBe(true);
    });

    it('rejects invalid emails and empty codes', () => {
      expect(
        signInCodeSchema.safeParse({ email: 'bad', code: '123456' }).success,
      ).toBe(false);
      expect(
        signInCodeSchema.safeParse({ email: 'user@example.com', code: '' })
          .success,
      ).toBe(false);
    });
  });

  describe('handoffSchema', () => {
    it('accepts a token and valid handoff', () => {
      expect(
        handoffSchema.safeParse({
          token: 'handoff-token',
          handoff: {
            redirectUri: 'https://app.example.com/callback',
            codeChallenge,
          },
        }).success,
      ).toBe(true);
    });

    it('rejects missing tokens and invalid handoffs', () => {
      expect(
        handoffSchema.safeParse({
          token: '',
          handoff: {
            redirectUri: 'https://app.example.com/callback',
            codeChallenge,
          },
        }).success,
      ).toBe(false);
      expect(
        handoffSchema.safeParse({
          token: 'handoff-token',
          handoff: {
            redirectUri: 'https://app.example.com/callback',
            codeChallenge: 'bad',
          },
        }).success,
      ).toBe(false);
      expect(handoffSchema.safeParse({ token: 'handoff-token' }).success).toBe(
        false,
      );
    });
  });
});
