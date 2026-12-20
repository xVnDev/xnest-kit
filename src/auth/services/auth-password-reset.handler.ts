import { Injectable, Optional } from '@nestjs/common';
import {
  AuthenticationRegistry,
  PasswordResetHandler,
  type PasswordResetAccount,
  type PasswordResetLink,
} from '@nestjs/authentication';
import { Mailer } from '@nestjs/mail';

import { AuthUsersService } from './auth-users.service.js';

/** Default password reset handler backed by TypeORM users and optional mailer. */
@Injectable()
export class AuthPasswordResetHandler extends PasswordResetHandler {
  constructor(
    private readonly users: AuthUsersService,
    @Optional() private readonly mailer: Mailer | undefined,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('passwordReset', this);
  }

  async findUser(email: string): Promise<PasswordResetAccount | null> {
    const found = await this.users.findCredentials(email);
    if (!found) return null;
    return {
      id: found.user.id,
      email: found.user.email,
      passwordHash: found.passwordHash,
    };
  }

  async send(link: PasswordResetLink): Promise<void> {
    if (!this.mailer) return;
    await this.mailer.send({
      to: link.email,
      subject: 'Reset your password',
      text: `Reset your password: ${link.url}`,
      html: `<p>Reset your password:</p><p><a href="${link.url}">${link.url}</a></p>`,
    });
  }

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    await this.users.updatePasswordHash(userId, passwordHash);
  }
}
