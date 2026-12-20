import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, MfaService, SignInService } from '@nestjs/authentication';

import type { AuthUser } from '../interfaces/auth-user.interface.js';
import { confirmMfaSchema, mfaCodeSchema, type ConfirmMfaDto, type MfaCodeDto } from '../dto/auth.schemas.js';

@Controller('auth/mfa')
export class AuthMfaController {
  constructor(
    private readonly mfa: MfaService,
    private readonly signIn: SignInService,
  ) {}

  @Post('enroll')
  async enroll(@CurrentUser() user: AuthUser) {
    // accountName defaults to email; app can provide custom controller if needed
    return this.mfa.enroll(user.id, user.email);
  }

  @Post('confirm')
  @HttpCode(204)
  async confirm(@CurrentUser() user: AuthUser, @Body({ schema: confirmMfaSchema }) body: ConfirmMfaDto): Promise<void> {
    await this.signIn.confirmMfa(user.id, body.code);
  }

  @Post('verify')
  @HttpCode(200)
  async verify(@Body({ schema: mfaCodeSchema }) body: MfaCodeDto) {
    const result = await this.signIn.completeMfa({
      ...(body.code ? { code: body.code } : {}),
      ...(body.recoveryCode ? { recoveryCode: body.recoveryCode } : {}),
    });
    return { ok: Boolean(result) };
  }
}
