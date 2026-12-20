import { Body, Controller, Get, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { CurrentUser, Public, SignInService } from '@nestjs/authentication';

import type { AuthUser } from '../interfaces/auth-user.interface.js';
import { signInSchema, signUpSchema, type SignInDto, type SignUpDto } from '../dto/auth.schemas.js';
import { AuthPasswordService } from '../services/auth-password.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly passwords: AuthPasswordService,
    private readonly signInService: SignInService,
  ) {}

  @Public()
  @Post('sign-up')
  async signUp(@Body({ schema: signUpSchema }) body: SignUpDto) {
    const user = await this.passwords.register(body.email, body.password, body.name ?? null);
    await this.signInService.signIn(user.id, { method: 'password' });
    return user;
  }

  @Public()
  @Post('sign-in')
  @HttpCode(200)
  async signIn(@Body({ schema: signInSchema }) body: SignInDto) {
    const user = await this.passwords.validate(body.email, body.password);
    const { session } = await this.signInService.signIn(user.id, { method: 'password' });
    return { user, mfaRequired: session.mfa === 'pending' };
  }

  @Post('sign-out')
  @HttpCode(204)
  async signOut(): Promise<void> {
    await this.signInService.signOut();
  }

  @Post('sign-out-everywhere')
  @HttpCode(204)
  async signOutEverywhere(@CurrentUser() user: AuthUser): Promise<void> {
    await this.signInService.signOutEverywhere(user.id);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
