/**
 * Access and refresh token endpoints for token-based clients, following the
 * `TokensController` from the NestJS authentication documentation.
 *
 * The routes are public: the first factor is the email/password pair in the
 * request body. `TokenService.issue()` signs an access token and starts a
 * rotating refresh-token family; `refresh()` spends one token and returns its
 * successor; `revoke()` ends the family on this device.
 *
 * @see https://docs.nestjs.com/security/authentication.md#issue-tokens-to-the-mobile-app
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
import { Public, TokenService } from '@nestjs/authentication';

import {
  refreshSchema,
  signInSchema,
  type RefreshDto,
  type SignInDto,
} from '../dto/auth.schemas.js';
import { CredentialsService } from '../services/credentials.service.js';

/**
 * Public controller mounted at `auth/token` for bearer-token clients.
 *
 * @see https://docs.nestjs.com/security/authentication.md#issue-tokens-to-the-mobile-app
 * @see https://docs.nestjs.com/controllers.md
 */
@Public()
@Controller('auth/token')
export class TokensController {
  /**
   * Creates the token controller.
   *
   * @param credentials - Credentials service used to verify the first factor.
   * @param tokenService - Nest service that issues, refreshes and revokes tokens.
   * @see https://docs.nestjs.com/security/authentication.md#issue-tokens-to-the-mobile-app
   */
  constructor(
    private readonly credentials: CredentialsService,
    private readonly tokenService: TokenService,
  ) {}

  /**
   * Exchanges email/password credentials for an access and refresh token pair.
   *
   * The `amr: ['pwd']` claim records the first factor and is preserved by every
   * later refresh of this token family.
   *
   * @param body - Validated sign-in payload containing email and password.
   * @returns The token pair and its `expiresIn` lifetime in seconds.
   * @throws {UnauthorizedException} When the email or password is wrong.
   * @see https://docs.nestjs.com/security/authentication.md#issue-tokens-to-the-mobile-app
   */
  @Post()
  @HttpCode(200)
  async issue(@Body({ schema: signInSchema }) body: SignInDto) {
    const user = await this.credentials.verify(body.email, body.password);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.tokenService.issue(user.id, {
      method: 'password',
      claims: { amr: ['pwd'] },
    });
  }

  /**
   * Spends a refresh token and returns the next token pair in its family.
   *
   * An unknown, expired or reused token is refused by `TokenService.refresh()`;
   * reuse revokes the whole family and the module answers `401`.
   *
   * @param body - Validated payload containing the refresh token.
   * @returns The new access token, its successor refresh token and `expiresIn`.
   * @see https://docs.nestjs.com/security/authentication.md#issue-tokens-to-the-mobile-app
   */
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Body({ schema: refreshSchema }) body: RefreshDto) {
    return this.tokenService.refresh(body.refreshToken);
  }

  /**
   * Revokes the refresh-token family this token belongs to.
   *
   * Like RFC 7009, an unknown token gets the same answer as a known one.
   *
   * @param body - Validated payload containing the refresh token.
   * @returns No content after revocation is requested.
   * @see https://docs.nestjs.com/security/authentication.md#let-customers-manage-their-sessions
   */
  @Post('revoke')
  @HttpCode(204)
  async revoke(
    @Body({ schema: refreshSchema }) body: RefreshDto,
  ): Promise<void> {
    await this.tokenService.revoke(body.refreshToken);
  }
}
