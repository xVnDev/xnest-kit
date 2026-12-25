/**
 * Email verification controller.
 *
 * Provides endpoints to request and confirm email verification tokens.
 * It uses NestJS controller routing and the authentication package's email
 * verification service to complete the verification flow.
 *
 * @see https://docs.nestjs.com/controllers.md
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/application/validation.md
 */
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  HttpCode,
  Post,
} from '@nestjs/common';
import {
  CurrentUser,
  EmailVerificationService,
  Public,
} from '@nestjs/authentication';

import type { AuthUser } from '../interfaces/user.interface.js';
import { tokenSchema, type TokenDto } from '../dto/auth.schemas.js';

/**
 * Controller that handles email verification routes under `auth/email`.
 *
 * @see https://docs.nestjs.com/controllers.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
@Controller('auth/email')
export class EmailVerificationController {
  constructor(private readonly emailVerification: EmailVerificationService) {}

  /**
   * Sends a new verification link to the signed-in user's current address.
   *
   * Named `resend` as in the NestJS docs: the route is not public, so it
   * reveals nothing about other accounts.
   *
   * @param user - Authenticated user who should receive the verification message.
   * @returns No content after the verification request is accepted.
   * @throws {ConflictException} When the address is already verified.
   * @see https://docs.nestjs.com/security/authentication.md#verify-email-addresses
   */
  @Post('verification')
  @HttpCode(202)
  async resend(@CurrentUser() user: AuthUser): Promise<void> {
    if (user.emailVerified) {
      throw new ConflictException('Email address already verified');
    }
    await this.emailVerification.send({ id: user.id, email: user.email });
  }

  /**
   * Verifies an email address using the token posted by the verification page.
   *
   * Links are checked with POST so mail scanners and previews cannot spend
   * them. Unknown, used or expired tokens get one generic `400`.
   *
   * @param body - Validated payload containing the email verification token.
   * @returns The verified email address and its verification flag.
   * @throws {BadRequestException} When the token is invalid, used or expired.
   * @see https://docs.nestjs.com/security/authentication.md#verify-email-addresses
   */
  @Public()
  @Post('verify')
  @HttpCode(200)
  async verify(@Body({ schema: tokenSchema }) body: TokenDto) {
    const verified = await this.emailVerification.verify(body.token);
    if (!verified) {
      throw new BadRequestException('Invalid or expired link');
    }
    return { email: verified.email, emailVerified: true };
  }
}
