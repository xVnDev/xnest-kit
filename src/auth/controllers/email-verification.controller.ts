import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, EmailVerificationService, Public } from '@nestjs/authentication';

import type { AuthUser } from '../interfaces/user.interface.js';
import { tokenSchema, type TokenDto } from '../dto/auth.schemas.js';

@Controller('auth/email')
export class EmailVerificationController {
  constructor(private readonly emailVerification: EmailVerificationService) {}

  @Post('verification')
  @HttpCode(202)
  async request(@CurrentUser() user: AuthUser): Promise<void> {
    await this.emailVerification.send({ id: user.id, email: user.email });
  }

  @Public()
  @Post('verify')
  @HttpCode(204)
  async verify(@Body({ schema: tokenSchema }) body: TokenDto): Promise<void> {
    await this.emailVerification.verify(body.token);
  }
}
