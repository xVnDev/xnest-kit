import { ConflictException, ForbiddenException } from '@nestjs/common';
import type {
  AuthenticationRegistry,
  OAuthTokens,
  OidcProfile,
  OidcResolveContext,
} from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';

import type { AuthUser } from '../interfaces/user.interface.js';
import { OidcAccountResolverImpl } from './oidc-account.resolver.js';
import type { UsersService } from './users.service.js';

const baseUser: AuthUser = {
  id: 'user-1',
  email: 'user@example.com',
  emailVerified: true,
  roles: ['customer'],
  name: null,
  isActive: true,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

const tokens: OAuthTokens = { accessToken: 'access-token' };

function makeProfile(overrides: Partial<OidcProfile> = {}): OidcProfile {
  return {
    provider: 'google',
    subject: 'sub-1',
    email: 'user@example.com',
    emailVerified: true,
    name: 'Alice',
    claims: {},
    ...overrides,
  };
}

function createResolver() {
  const findByIdentity = vi.fn().mockResolvedValue(null);
  const findByEmail = vi.fn().mockResolvedValue(null);
  const create = vi.fn().mockResolvedValue(baseUser);
  const linkIdentity = vi.fn().mockResolvedValue(baseUser);
  const users = {
    findByIdentity,
    findByEmail,
    create,
    linkIdentity,
  } as unknown as UsersService;
  const registerHandler = vi.fn();
  const registry = { registerHandler } as unknown as AuthenticationRegistry;
  const resolver = new OidcAccountResolverImpl(users, registry);

  return {
    resolver,
    registerHandler,
    findByIdentity,
    findByEmail,
    create,
    linkIdentity,
  };
}

describe('OidcAccountResolverImpl', () => {
  it('registers itself with the authentication registry', () => {
    const { resolver, registerHandler } = createResolver();

    expect(registerHandler).toHaveBeenCalledWith('oidc', resolver);
  });

  describe('link flow', () => {
    it('links the identity to the signed-in user', async () => {
      const { resolver, findByIdentity, linkIdentity } = createResolver();
      const context: OidcResolveContext = { linkTo: { id: 'user-1' } };

      await expect(
        resolver.resolveUser(makeProfile(), tokens, context),
      ).resolves.toEqual(baseUser);
      expect(findByIdentity).toHaveBeenCalledWith('google', 'sub-1');
      expect(linkIdentity).toHaveBeenCalledWith('user-1', 'google', 'sub-1');
    });

    it('links the identity when no matching identity exists yet', async () => {
      const { resolver, findByIdentity, linkIdentity } = createResolver();

      await expect(
        resolver.resolveUser(makeProfile(), tokens, {
          linkTo: { id: 'user-1' },
        }),
      ).resolves.toEqual(baseUser);
      expect(findByIdentity).toHaveBeenCalledWith('google', 'sub-1');
      expect(linkIdentity).toHaveBeenCalledWith('user-1', 'google', 'sub-1');
    });

    it('rejects linking an identity owned by another user', async () => {
      const { resolver, findByIdentity, linkIdentity } = createResolver();
      findByIdentity.mockResolvedValueOnce({ ...baseUser, id: 'user-2' });

      await expect(
        resolver.resolveUser(makeProfile(), tokens, {
          linkTo: { id: 'user-1' },
        }),
      ).rejects.toThrow(ConflictException);
      expect(linkIdentity).not.toHaveBeenCalled();
    });
  });

  describe('sign-in flow', () => {
    it('returns a returning user matched by provider identity', async () => {
      const { resolver, findByIdentity, findByEmail } = createResolver();
      findByIdentity.mockResolvedValueOnce(baseUser);

      await expect(
        resolver.resolveUser(makeProfile(), tokens, {}),
      ).resolves.toEqual({ id: 'user-1' });
      expect(findByEmail).not.toHaveBeenCalled();
    });

    it('refuses a profile without an email', async () => {
      const { resolver, findByEmail } = createResolver();
      const profile = makeProfile();
      delete profile.email;

      await expect(
        resolver.resolveUser(profile, tokens, {}),
      ).resolves.toBeNull();
      expect(findByEmail).not.toHaveBeenCalled();
    });

    it('refuses an unverified profile email', async () => {
      const { resolver, findByEmail } = createResolver();

      await expect(
        resolver.resolveUser(makeProfile({ emailVerified: false }), tokens, {}),
      ).resolves.toBeNull();
      expect(findByEmail).not.toHaveBeenCalled();
    });

    it('creates and links a new user from a verified email', async () => {
      const { resolver, findByEmail, create, linkIdentity } = createResolver();
      const created = { ...baseUser, id: 'new-1' };
      create.mockResolvedValueOnce(created);
      linkIdentity.mockResolvedValueOnce(created);

      await expect(
        resolver.resolveUser(makeProfile({ name: 'Alice' }), tokens, {}),
      ).resolves.toEqual(created);
      expect(findByEmail).toHaveBeenCalledWith('user@example.com');
      expect(create).toHaveBeenCalledWith({
        email: 'user@example.com',
        emailVerified: true,
        name: 'Alice',
        roles: ['customer'],
        passwordHash: null,
      });
      expect(linkIdentity).toHaveBeenCalledWith('new-1', 'google', 'sub-1');
    });

    it('stores a null name when the profile has no name', async () => {
      const { resolver, create } = createResolver();
      create.mockResolvedValueOnce({ ...baseUser, id: 'new-1' });
      const profile = makeProfile();
      delete profile.name;

      await resolver.resolveUser(profile, tokens, {});

      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ name: null }),
      );
    });

    it('refuses to link to an existing unverified local account', async () => {
      const { resolver, findByEmail, linkIdentity } = createResolver();
      findByEmail.mockResolvedValueOnce({
        ...baseUser,
        emailVerified: false,
      });

      await expect(
        resolver.resolveUser(makeProfile(), tokens, {}),
      ).rejects.toThrow(ForbiddenException);
      expect(linkIdentity).not.toHaveBeenCalled();
    });

    it('links to an existing verified local account', async () => {
      const { resolver, findByEmail, create, linkIdentity } = createResolver();
      findByEmail.mockResolvedValueOnce(baseUser);

      await expect(
        resolver.resolveUser(makeProfile(), tokens, {}),
      ).resolves.toEqual(baseUser);
      expect(create).not.toHaveBeenCalled();
      expect(linkIdentity).toHaveBeenCalledWith('user-1', 'google', 'sub-1');
    });
  });
});
