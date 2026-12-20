import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Public, TokenService } from '@nestjs/authentication';

import { refreshSchema, signInSchema, type RefreshDto, type SignInDto } from '../dto/auth.schemas.js';
import { AuthPasswordService } from '../services/auth-password.service.js';

@Public()
@Controller('auth/token')
export class AuthTokenController {
  constructor(
    private readonly passwords: AuthPasswordService,
    private readonly tokenService: TokenService,
  ) {}

  @Post()
  @HttpCode(200)
  async issue(@Body({ schema: signInSchema }) body: SignInDto) {
    const user = await this.passwords.validate(body.email, body.password);
    return this.tokenService.issue(user.id, { method: 'password', claims: { amr: ['pwd'] } });
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(@Body({ schema: refreshSchema }) body: RefreshDto) {
    return this.tokenService.refresh(body.refreshToken);
  }

  @Post('revoke')
  @HttpCode(204)
  async revoke(@Body({ schema: refreshSchema }) body: RefreshDto): Promise<void> {
    const ok = await this.tokenService.revoke(body.refreshToken);
    void ok;
  }
}
