/**
 * Password reset controller.
 *
 * Provides public endpoints for requesting password reset messages and applying
 * password resets. It uses NestJS controllers and schema-based request
 * validation for the reset flow.
 *
 * @see https://docs.nestjs.com/controllers.md
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/application/validation.md
 */
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Public, PasswordResetService } from '@nestjs/authentication';

import {
  emailSchema,
  resetPasswordSchema,
  type EmailDto,
  type ResetPasswordDto,
} from '../dto/auth.schemas.js';

/**
 * Controller that handles public password reset routes.
 *
 * @see https://docs.nestjs.com/controllers.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
@Public()
@Controller('auth/password')
export class PasswordResetController {
  constructor(private readonly passwordReset: PasswordResetService) {}

  /**
   * Requests a reset link for an address without revealing whether it exists.
   *
   * Following the NestJS docs, this handler does not `await` the service call:
   * `request()` returns before looking the address up, so a known and an
   * unknown address get the same `202` in the same time. Later mail failures
   * are logged by the authentication module.
   *
   * @param body - Validated payload containing the account email address.
   * @returns No content after the reset request is accepted.
   * @see https://docs.nestjs.com/security/authentication.md#reset-forgotten-passwords
   */
  @Post('forgot')
  @HttpCode(202)
  forgot(@Body({ schema: emailSchema }) body: EmailDto): void {
    this.passwordReset.request(body.email);
  }

  /**
   * Resets a password using a valid reset token.
   *
   * @param body - Validated payload containing the reset token, new password, and optional sign-in flag.
   * @returns The result of the password reset operation.
   * @see https://docs.nestjs.com/controllers.md
   * @see https://docs.nestjs.com/application/validation.md
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Post('reset')
  @HttpCode(200)
  async reset(@Body({ schema: resetPasswordSchema }) body: ResetPasswordDto) {
    return this.passwordReset.reset(body.token, body.password, {
      signIn: body.signIn ?? false,
    });
  }
}
