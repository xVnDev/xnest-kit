/**
 * Default Nest authentication password-reset handler implementation.
 *
 * This handler implements the framework password-reset contract by locating the
 * account for a reset request, optionally delivering the reset link, and persisting
 * the new password hash once the reset flow completes.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/encryption-and-hashing.md
 * @see https://docs.nestjs.com/application/mail.md
 */
import { Injectable, Optional } from '@nestjs/common';
import {
  AuthenticationRegistry,
  PasswordResetHandler,
  type PasswordResetAccount,
  type PasswordResetLink,
} from '@nestjs/authentication';
import { Mailer } from '@nestjs/mail';

import { UsersService } from './users.service.js';

/**
 * Handles password-reset lookup, delivery, and password hash updates.
 *
 * It uses the user service as the credential source for reset eligibility, sends
 * reset links through the Nest mailer when configured, and updates the stored
 * password hash after a successful reset.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/encryption-and-hashing.md
 */
@Injectable()
export class PasswordResetHandlerImpl extends PasswordResetHandler {
  /**
   * Creates the password-reset handler and registers it with Nest authentication.
   *
   * @param users - User service used to look up reset candidates and store updated password hashes.
   * @param mailer - Optional Nest mailer used to deliver password-reset messages.
   * @param registry - Authentication registry that receives this handler under the `passwordReset` key.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/providers.md
   */
  constructor(
    private readonly users: UsersService,
    @Optional() private readonly mailer: Mailer | undefined,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('passwordReset', this);
  }

  /**
   * Finds the account that should receive a password-reset flow for an email address.
   *
   * The returned account carries its stored address and current password hash.
   * The hash may be `null` for an account that signed in only through an external
   * provider: a reset then sets its first local password. The link only works
   * while that hash is unchanged, so changing a password invalidates old links.
   *
   * @param email - Normalized address requesting a password reset.
   * @returns The account record, or `null` when no matching user exists.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/security/encryption-and-hashing.md
   */
  async findUser(email: string): Promise<PasswordResetAccount | null> {
    const found = await this.users.findCredentials(email);
    if (!found) return null;
    return {
      id: found.user.id,
      email: found.user.email,
      passwordHash: found.passwordHash,
    };
  }

  /**
   * Delivers a password-reset link to the target account.
   *
   * If no mailer is configured, the method returns without sending so applications can
   * plug in a different delivery mechanism.
   *
   * @param link - Password-reset payload containing the recipient and reset URL.
   * @returns A promise that resolves after the reset message is sent or skipped.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/application/mail.md
   */
  async send(link: PasswordResetLink): Promise<void> {
    if (!this.mailer) return;
    await this.mailer.send({
      to: link.email,
      subject: 'Reset your password',
      text: `Reset your password: ${link.url}`,
      html: `<p>Reset your password:</p><p><a href="${link.url}">${link.url}</a></p>`,
    });
  }

  /**
   * Persists a newly generated password hash for the reset user.
   *
   * @param userId - Identifier of the user whose password hash should be replaced.
   * @param passwordHash - Newly hashed password value to store.
   * @returns A promise that resolves when the password hash has been updated.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/security/encryption-and-hashing.md
   */
  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    await this.users.updatePasswordHash(userId, passwordHash);
  }
}
