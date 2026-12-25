/**
 * Default Nest authentication email-verification handler implementation.
 *
 * This handler plugs into the NestJS authentication email-verification flow by
 * registering itself with the authentication registry and fulfilling the
 * framework contract for delivering verification links and marking users as
 * verified after successful confirmation.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/application/mail.md
 * @see https://docs.nestjs.com/providers.md
 */
import { Injectable, Optional } from '@nestjs/common';
import {
  AuthenticationRegistry,
  EmailVerificationHandler,
  type EmailVerificationLink,
} from '@nestjs/authentication';
import { Mailer } from '@nestjs/mail';

import { UsersService } from './users.service.js';

/**
 * Handles email-verification delivery and completion for the authentication module.
 *
 * When a verification link is issued, this handler sends the link via the configured
 * Nest mailer (if available). When verification succeeds, it marks the target user/email
 * as verified in the user store.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/application/mail.md
 */
@Injectable()
export class EmailVerificationHandlerImpl extends EmailVerificationHandler {
  /**
   * Creates the email-verification handler and registers it with Nest authentication.
   *
   * @param users - User service used to persist email-verification state.
   * @param mailer - Optional Nest mailer used to deliver verification messages.
   * @param registry - Authentication registry that receives this handler under the `emailVerification` key.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/providers.md
   */
  constructor(
    private readonly users: UsersService,
    @Optional() private readonly mailer: Mailer | undefined,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('emailVerification', this);
  }

  /**
   * Delivers an email-verification link to the user.
   *
   * If no mailer is configured, the method returns without throwing so an application
   * can provide an alternative delivery strategy by overriding this handler.
   *
   * @param link - Verification link payload produced by the authentication flow, including recipient and URL.
   * @returns A promise that resolves when delivery has been attempted or intentionally skipped.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/application/mail.md
   */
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

  /**
   * Marks a user email address as verified after a valid verification flow completes.
   *
   * @param userId - Identifier of the user whose email should be marked verified.
   * @param email - Email address that was successfully verified.
   * @returns `true` when the address still matched and was marked verified, `false` otherwise.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async markVerified(userId: string, email: string): Promise<boolean> {
    return this.users.markEmailVerified(userId, email);
  }
}
