import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { MagicLinkService, Public } from '@nestjs/authentication';

import { emailSchema, tokenSchema, type EmailDto, type TokenDto } from '../dto/auth.schemas.js';

@Public()
@Controller('auth/magic-link')
export class AuthMagicLinkController {
  constructor(private readonly magicLinks: MagicLinkService) {}

  @Post()
  @HttpCode(202)
  async create(@Body({ schema: emailSchema }) body: EmailDto): Promise<void> {
    await this.magicLinks.create(body.email);
  }

  @Post('consume')
  @HttpCode(200)
  async consume(@Body({ schema: tokenSchema }) body: TokenDto) {
    return this.magicLinks.consume(body.token);
  }
}
