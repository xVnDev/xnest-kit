import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Public, PasswordResetService } from '@nestjs/authentication';

import {
  emailSchema,
  resetPasswordSchema,
  type EmailDto,
  type ResetPasswordDto,
} from '../dto/auth.schemas.js';

@Public()
@Controller('auth/password')
export class PasswordResetController {
  constructor(private readonly passwordReset: PasswordResetService) {}

  @Post('forgot')
  @HttpCode(202)
  async forgot(@Body({ schema: emailSchema }) body: EmailDto): Promise<void> {
    await this.passwordReset.request(body.email);
  }

  @Post('reset')
  @HttpCode(200)
  async reset(@Body({ schema: resetPasswordSchema }) body: ResetPasswordDto) {
    return this.passwordReset.reset(body.token, body.password, { signIn: body.signIn ?? false });
  }
}
