import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, SessionCookieProvider, type SessionRecord } from '@nestjs/authentication';

import type { AuthUser } from '../interfaces/auth-user.interface.js';
import { AuthUsersService } from '../services/auth-users.service.js';

/** Cookie-session provider backed by TypeORM users. */
@Injectable()
export class SessionAuthProvider extends SessionCookieProvider<AuthUser> {
  constructor(
    private readonly users: AuthUsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  async validate(session: SessionRecord): Promise<AuthUser | null> {
    return this.users.findById(session.userId);
  }
}
