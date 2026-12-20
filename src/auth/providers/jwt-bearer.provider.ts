import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';

import type { AuthUser } from '../interfaces/user.interface.js';
import { UsersService } from '../services/users.service.js';

/** JWT bearer provider backed by TypeORM users. */
@Injectable()
export class JwtBearerAuthProvider extends JwtBearerProvider<AuthUser> {
  constructor(
    private readonly users: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  async validate({ sub }: JwtClaims): Promise<AuthUser | null> {
    return sub ? this.users.findById(sub) : null;
  }
}
