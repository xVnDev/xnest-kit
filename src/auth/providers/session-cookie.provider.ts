/**
 * TypeORM-backed implementation of the NestJS session credential provider.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/http/session.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';

import type { AuthUser } from '../interfaces/user.interface.js';
import { UsersService } from '../services/users.service.js';

/**
 * Session cookie credential provider backed by TypeORM users.
 *
 * Mirrors `SessionAuth` from the NestJS authentication docs: `validate()`
 * reloads the user on every request, so a deleted user loses access at once.
 * Registered first in the provider chain (order `0`).
 *
 * @see https://docs.nestjs.com/security/authentication.md#register-the-authentication-module
 * @see https://docs.nestjs.com/http/session.md
 */
@Injectable()
export class SessionCookieAuthProvider extends SessionCookieProvider<AuthUser> {
  /**
   * Creates the provider and registers it first in the credential chain.
   *
   * @param users - User service used to reload the session's user.
   * @param registry - Authentication registry for this provider.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  constructor(
    private readonly users: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 0 });
  }

  /**
   * Resolves the user for a live session cookie.
   *
   * @param session - Session record loaded by the session store.
   * @returns The public user, or `null` to end the session (for a deleted user).
   * @see https://docs.nestjs.com/security/authentication.md#register-the-authentication-module
   */
  async validate(session: SessionRecord): Promise<AuthUser | null> {
    return this.users.findById(session.userId);
  }
}
