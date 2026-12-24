/**
 * Default Nest authentication OIDC account resolver implementation.
 *
 * This resolver connects OpenID Connect login data to the local user store by
 * registering itself with the NestJS authentication registry and implementing the
 * account-resolution contract used after an OIDC profile is authenticated.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/tutorials/google-login.md
 * @see https://docs.nestjs.com/providers.md
 */
import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import {
  AuthenticationRegistry,
  OidcAccountResolver,
  type OAuthTokens,
  type OidcProfile,
  type OidcResolveContext,
} from '@nestjs/authentication';

import { UsersService } from './users.service.js';

/**
 * Resolves an authenticated OIDC identity to a local application user.
 *
 * Returning users are found by the stable `(provider, subject)` pair, not by email.
 * A verified new address creates an account, `?link=true` attaches the identity
 * to the signed-in user, and email-based linking additionally requires that the
 * local address was verified.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/tutorials/google-login.md
 */
@Injectable()
export class OidcAccountResolverImpl extends OidcAccountResolver {
  /**
   * Creates the OIDC account resolver and registers it with Nest authentication.
   *
   * @param users - User service used to find or create locally stored users.
   * @param registry - Authentication registry that receives this resolver under the `oidc` key.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/providers.md
   */
  constructor(
    private readonly users: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('oidc', this);
  }

  /**
   * Resolves the local user for an authenticated OIDC identity.
   *
   * The flow follows the NestJS docs: returning users are found by the stable
   * `(provider, subject)` pair; a `?link=true` flow attaches the identity to
   * the signed-in user; a first visit creates an account only from an address
   * the provider verified. Linking by email additionally requires that the
   * local account owner proved the address, which prevents pre-hijacking.
   *
   * @param profile - Verified OIDC profile and claims from the provider.
   * @param _tokens - OAuth/OIDC tokens; unused by this default resolver.
   * @param context - Contains `linkTo` when a signed-in user started a link flow.
   * @returns The local user to sign in, or `null` to refuse with `403`.
   * @throws {ConflictException} When the provider identity belongs to another user.
   * @throws {ForbiddenException} When email verification is missing on either side.
   * @see https://docs.nestjs.com/security/authentication.md#add-sign-in-with-google
   * @see https://docs.nestjs.com/tutorials/google-login.md
   */
  async resolveUser(
    profile: OidcProfile,
    _tokens: OAuthTokens,
    context: OidcResolveContext,
  ): Promise<{ id: string } | null> {
    const linked = await this.users.findByIdentity(
      profile.provider,
      profile.subject,
    );

    if (context.linkTo) {
      if (linked && linked.id !== context.linkTo.id) {
        throw new ConflictException(
          'This provider account belongs to another user',
        );
      }
      return this.users.linkIdentity(
        context.linkTo.id,
        profile.provider,
        profile.subject,
      );
    }

    if (linked) {
      return { id: linked.id };
    }

    if (!profile.email || !profile.emailVerified) {
      return null;
    }

    const existing = await this.users.findByEmail(profile.email);
    if (!existing) {
      const created = await this.users.create({
        email: profile.email,
        emailVerified: true,
        name: profile.name ?? null,
        roles: ['customer'],
        passwordHash: null,
      });
      return this.users.linkIdentity(
        created.id,
        profile.provider,
        profile.subject,
      );
    }

    if (!existing.emailVerified) {
      throw new ForbiddenException(
        'Sign in with your password, then connect this provider from your account',
      );
    }
    return this.users.linkIdentity(
      existing.id,
      profile.provider,
      profile.subject,
    );
  }
}
