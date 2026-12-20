import { Injectable, Optional } from '@nestjs/common';
import { AuthenticationRegistry, EmailVerificationHandler, type EmailVerificationLink } from '@nestjs/authentication';
import { Mailer } from '@nestjs/mail';

import { AuthUsersService } from './auth-users.service.js';

/** Default email verification handler: marks user verified and optionally mails link. */
@Injectable()
export class AuthEmailVerificationHandler extends EmailVerificationHandler {
  constructor(
    private readonly users: AuthUsersService,
    @Optional() private readonly mailer: Mailer | undefined,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('emailVerification', this);
  }

  async send(link: EmailVerificationLink): Promise<void> {
    if (!this.mailer) {
      // No mailer configured; app can override this handler.
      return;
    }
    await this.mailer.send({
      to: link.email,
      subject: 'Verify your email',
      text: `Verify your email: ${link.url}`,
      html: `<p>Verify your email:</p><p><a href="${link.url}">${link.url}</a></p>`,
    });
  }

  async markVerified(userId: string, email: string): Promise<boolean> {
    await this.users.markEmailVerified(userId, email);
    return true;
  }
}
