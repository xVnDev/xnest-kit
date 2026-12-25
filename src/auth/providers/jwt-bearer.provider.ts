/**
 * TypeORM-backed implementation of the NestJS JWT bearer credential provider.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/tutorials/rest-api-jwt-authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';

import type { AuthUser } from '../interfaces/user.interface.js';
import { UsersService } from '../services/users.service.js';

/**
 * JWT bearer credential provider backed by TypeORM users.
 *
 * Mirrors `JwtAuth` from the NestJS authentication docs: the base class
 * verifies the signature, expiry, issuer and audience, then `validate()`
 * reloads the current user from the `sub` claim. Registered second, after
 * the session provider (order `1`).
 *
 * @see https://docs.nestjs.com/security/authentication.md#issue-tokens-to-the-mobile-app
 * @see https://docs.nestjs.com/tutorials/rest-api-jwt-authentication.md
 */
@Injectable()
export class JwtBearerAuthProvider extends JwtBearerProvider<AuthUser> {
  /**
   * Creates the provider and registers it after the session provider.
   *
   * @param users - User service used to reload the token's user.
   * @param registry - Authentication registry for this provider.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  constructor(
    private readonly users: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 1 });
  }

  /**
   * Resolves the user named by a verified JWT's `sub` claim.
   *
   * @param claims - Verified access-token claims.
   * @returns The public user, or `null` to reject the token (for a deleted user).
   * @see https://docs.nestjs.com/security/authentication.md#issue-tokens-to-the-mobile-app
   */
  async validate({ sub }: JwtClaims): Promise<AuthUser | null> {
    return sub ? this.users.findById(sub) : null;
  }
}
