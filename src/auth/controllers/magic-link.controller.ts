/**
 * Magic link authentication controller.
 *
 * Handles passwordless sign-in by issuing magic links and consuming them.
 * The controller relies on NestJS routing plus the authentication package's
 * magic link service.
 *
 * @see https://docs.nestjs.com/controllers.md
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/application/validation.md
 */
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { MagicLinkService, Public } from '@nestjs/authentication';

import { emailSchema, tokenSchema, type EmailDto, type TokenDto } from '../dto/auth.schemas.js';

/**
 * Controller that exposes public magic-link authentication routes.
 *
 * @see https://docs.nestjs.com/controllers.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
@Public()
@Controller('auth/magic-link')
export class MagicLinkController {
  constructor(private readonly magicLinks: MagicLinkService) {}

  /**
   * Requests a magic link for the supplied email address.
   *
   * Named `request` as in the NestJS docs. The route always answers `202`;
   * the account is only created when the link is used, and the link proves
   * ownership of the address at that point.
   *
   * @param body - Validated payload containing the recipient email address.
   * @returns No content after the magic-link request is accepted.
   * @see https://docs.nestjs.com/security/authentication.md#add-magic-link-sign-in
   */
  @Post()
  @HttpCode(202)
  async request(@Body({ schema: emailSchema }) body: EmailDto): Promise<void> {
    await this.magicLinks.create(body.email);
  }

  /**
   * Consumes a magic-link token and completes the passwordless sign-in flow.
   *
   * @param body - Validated payload containing the magic-link token.
   * @returns The result of the magic-link consumption flow.
   * @see https://docs.nestjs.com/controllers.md
   * @see https://docs.nestjs.com/application/validation.md
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Post('consume')
  @HttpCode(200)
  async consume(@Body({ schema: tokenSchema }) body: TokenDto) {
    return this.magicLinks.consume(body.token);
  }
}
