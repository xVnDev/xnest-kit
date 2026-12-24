/**
 * Passwordless sign-in controller from the NestJS authentication docs.
 *
 * `request()` answers `202` for every address and only creates the account
 * when the link is used. `consume()` signs the browser in, `code()` accepts the
 * short code emailed with the link, and `handOff()` passes a sign-in made for a
 * token client back to that client without setting a session cookie.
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
import {
  MagicLinkService,
  Public,
  type HandoffRequest,
} from '@nestjs/authentication';

import {
  handoffSchema,
  magicLinkRequestSchema,
  signInCodeSchema,
  tokenSchema,
  type HandoffDto,
  type HandoffRequestDto,
  type MagicLinkRequestDto,
  type SignInCodeDto,
  type TokenDto,
} from '../dto/auth.schemas.js';

/**
 * Converts a validated Zod body into the framework's `HandoffRequest`.
 *
 * `exactOptionalPropertyTypes` requires an absent `state` rather than an
 * explicit `undefined`, which the conditional spread provides.
 *
 * @param body - Validated PKCE values from the request body.
 * @returns The handoff request expected by `MagicLinkService`.
 * @see https://docs.nestjs.com/security/authentication.md
 */
const toHandoffRequest = (body: HandoffRequestDto): HandoffRequest => ({
  redirectUri: body.redirectUri,
  codeChallenge: body.codeChallenge,
  ...(body.state ? { state: body.state } : {}),
});

/**
 * Public controller mounted at `auth/magic-link`.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/controllers.md
 */
@Public()
@Controller('auth/magic-link')
export class MagicLinkController {
  /**
   * Creates the controller with the magic-link service.
   *
   * @param magicLinks - Issues, consumes and hands off sign-in links.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  constructor(private readonly magicLinks: MagicLinkService) {}

  /**
   * Requests a magic link for an address.
   *
   * The route always answers `202`; the account is created only when the link
   * is used. A `handoff` request produces a link for a token client instead of
   * a cookie session, and `redirectTo` survives the round trip only when it is
   * a relative path.
   *
   * @param body - Validated address with optional redirect and handoff details.
   * @returns No content after the request is accepted.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Post()
  @HttpCode(202)
  async request(
    @Body({ schema: magicLinkRequestSchema }) body: MagicLinkRequestDto,
  ): Promise<void> {
    await this.magicLinks.create(body.email, {
      ...(body.redirectTo ? { redirectTo: body.redirectTo } : {}),
      ...(body.handoff ? { handoff: toHandoffRequest(body.handoff) } : {}),
    });
  }

  /**
   * Consumes the token posted back by the page the link opened.
   *
   * A link opened in another browser is refused before the token is looked up.
   * Unknown, used, expired and refused links all get the same generic `401`.
   * The service signs the user in through `SignInService`, so MFA still applies.
   *
   * @param body - Validated payload containing the magic-link token.
   * @returns The redirect path and whether a second factor is still required.
   * @throws {UnauthorizedException} When the link is invalid or not for this browser.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Post('consume')
  @HttpCode(200)
  async consume(@Body({ schema: tokenSchema }) body: TokenDto) {
    const result = await this.magicLinks.consume(body.token);
    if (!result) {
      throw new UnauthorizedException('Invalid or expired link');
    }
    return {
      redirectTo: result.redirectTo ?? '/',
      mfaRequired: result.session.mfa === 'pending',
    };
  }

  /**
   * Signs the requesting browser in with the short code from the email.
   *
   * The code and its link spend each other, so one email signs in once. Five
   * wrong guesses lock the code while the link in the same email still works.
   *
   * @param body - Validated address and code typed by the customer.
   * @returns The redirect path and whether a second factor is still required.
   * @throws {UnauthorizedException} When the code is invalid or used up.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Post('code')
  @HttpCode(200)
  async code(@Body({ schema: signInCodeSchema }) body: SignInCodeDto) {
    const result = await this.magicLinks.consumeCode(body.email, body.code);
    if (!result) {
      throw new UnauthorizedException('Invalid or expired code');
    }
    return {
      redirectTo: result.redirectTo ?? '/',
      mfaRequired: result.session.mfa === 'pending',
    };
  }

  /**
   * Hands a token-client link to the client that asked for it.
   *
   * No session is created: the page posts back the values carried by the link
   * URL, and the client exchanges the one-time code using its PKCE verifier.
   *
   * @param body - Validated token and PKCE values from the link's URL.
   * @returns The client's redirect URI, with the one-time code added by the service.
   * @throws {UnauthorizedException} When the link is invalid or already used.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Post('hand-off')
  @HttpCode(200)
  async handOff(@Body({ schema: handoffSchema }) body: HandoffDto) {
    const result = await this.magicLinks.handOff(
      body.token,
      toHandoffRequest(body.handoff),
    );
    if (!result) {
      throw new UnauthorizedException('Invalid or expired link');
    }
    return { redirectTo: result.redirectUri };
  }
}
