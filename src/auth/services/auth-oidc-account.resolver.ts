import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  OidcAccountResolver,
  type OAuthTokens,
  type OidcProfile,
  type OidcResolveContext,
} from '@nestjs/authentication';

import { AuthUsersService } from './auth-users.service.js';

/** Default OIDC account resolver: links by email, creates user if missing. */
@Injectable()
export class AuthOidcAccountResolver extends OidcAccountResolver {
  constructor(
    private readonly users: AuthUsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('oidc', this);
  }

  async resolveUser(
    profile: OidcProfile,
    _tokens: OAuthTokens,
    _context: OidcResolveContext,
  ): Promise<{ id: string } | null> {
    const email = profile.claims.email as string | undefined;
    if (!email) return null;
    const existing = await this.users.findByEmail(email);
    if (existing) return { id: existing.id };
    const created = await this.users.create({
      email,
      emailVerified: Boolean(profile.claims.email_verified),
      name: (profile.claims.name as string | undefined) ?? null,
      roles: ['customer'],
      passwordHash: null,
    });
    return { id: created.id };
  }
}
