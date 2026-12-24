/**
 * Core sign-up and sign-in controller from the NestJS authentication docs.
 *
 * Both routes are public. `SignInService.signIn()` is the single place where a
 * first factor becomes a session, so password, OIDC and magic-link flows all go
 * through it and the session cookie is set by the framework.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/controllers.md
 * @see https://docs.nestjs.com/application/validation.md
 */

import {
  Body,
  Controller,
  HttpCode,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { Public, SignInService } from '@nestjs/authentication';

import {
  signInSchema,
  signUpSchema,
  type SignInDto,
  type SignUpDto,
} from '../dto/auth.schemas.js';
import { CredentialsService } from '../services/credentials.service.js';

/**
 * Public controller exposing `auth/sign-up` and `auth/sign-in`.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/controllers.md
 */
@Public()
@Controller('auth')
export class AuthController {
  /**
   * Creates the controller with the credentials and sign-in services.
   *
   * @param credentialsService - Registers users and verifies passwords.
   * @param signInService - Turns a verified first factor into a session.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  constructor(
    private readonly credentialsService: CredentialsService,
    private readonly signInService: SignInService,
  ) {}

  /**
   * Registers a new user and signs them in.
   *
   * `register()` leaves the address unverified: typing an email into a form
   * does not prove ownership, so email verification is a separate step.
   *
   * @param body - Validated sign-up payload containing email, password and optional name.
   * @returns The newly created public user.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Post('sign-up')
  async signUp(@Body({ schema: signUpSchema }) body: SignUpDto) {
    const user = await this.credentialsService.register(
      body.email,
      body.password,
      body.name ?? null,
    );
    await this.signInService.signIn(user.id, { method: 'password' });
    return user;
  }

  /**
   * Verifies a password and starts a session.
   *
   * An unknown email and a wrong password get the same generic `401`. A user
   * with an authenticator gets a pending session, reported as `mfaRequired`.
   *
   * @param body - Validated sign-in payload containing email and password.
   * @returns Whether a second factor is still required.
   * @throws {UnauthorizedException} When the credentials are invalid.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Post('sign-in')
  @HttpCode(200)
  async signIn(@Body({ schema: signInSchema }) body: SignInDto) {
    const user = await this.credentialsService.verify(
      body.email,
      body.password,
    );
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const { session } = await this.signInService.signIn(user.id, {
      method: 'password',
    });
    return { mfaRequired: session.mfa === 'pending' };
  }
}
