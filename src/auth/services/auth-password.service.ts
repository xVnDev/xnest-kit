import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';

import type { AuthUser } from '../interfaces/auth-user.interface.js';
import { AuthUsersService } from './auth-users.service.js';

/** Password registration/login helpers. */
@Injectable()
export class AuthPasswordService {
  constructor(
    private readonly users: AuthUsersService,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async register(email: string, password: string, name?: string | null): Promise<AuthUser> {
    const existing = await this.users.findByEmail(email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }
    return this.users.create({
      email,
      name: name ?? null,
      passwordHash: await this.passwordHasher.hash(password),
      emailVerified: false,
      roles: ['customer'],
    });
  }

  async validate(email: string, password: string): Promise<AuthUser> {
    const user = await this.users.verifyPassword(email, password);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return user;
  }

  async hash(password: string): Promise<string> {
    return this.passwordHasher.hash(password);
  }
}
