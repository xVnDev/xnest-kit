import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';

import type { AuthUser } from '../interfaces/auth-user.interface.js';
import { AuthUsersService } from '../services/auth-users.service.js';

/** JWT bearer provider backed by TypeORM users. */
@Injectable()
export class JwtAuthProvider extends JwtBearerProvider<AuthUser> {
  constructor(
    private readonly users: AuthUsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  async validate({ sub }: JwtClaims): Promise<AuthUser | null> {
    return sub ? this.users.findById(sub) : null;
  }
}
