import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, SessionCookieProvider, type SessionRecord } from '@nestjs/authentication';

import type { AuthUser } from '../interfaces/user.interface.js';
import { UsersService } from '../services/users.service.js';

/** Cookie-session provider backed by TypeORM users. */
@Injectable()
export class SessionCookieAuthProvider extends SessionCookieProvider<AuthUser> {
  constructor(
    private readonly users: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  async validate(session: SessionRecord): Promise<AuthUser | null> {
    return this.users.findById(session.userId);
  }
}
