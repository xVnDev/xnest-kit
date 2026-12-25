/**
 * WebAuthn passkey controller from the NestJS authentication docs.
 *
 * A signed-in customer registers or removes passkeys; anyone may ask for
 * authentication options, and `authenticate()` signs the matching user in.
 * Browser-bound challenges keep both flows tied to the browser that started
 * them.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/controllers.md
 */

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import {
  CurrentUser,
  type PasskeyAuthenticationResponse,
  type PasskeyRegistrationResponse,
  PasskeyService,
  Public,
} from '@nestjs/authentication';

/**
 * Controller mounted at `auth/passkeys` for WebAuthn credential management.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 */
@Controller('auth/passkeys')
export class PasskeyController {
  /**
   * Creates the controller with the passkey service.
   *
   * @param passkeyService - Issues challenges and verifies WebAuthn responses.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  constructor(private readonly passkeyService: PasskeyService) {}

  /**
   * Starts registration of a passkey for the signed-in user.
   *
   * The user's existing credentials are excluded, so a device that already
   * holds one says so instead of adding a second.
   *
   * @param user - Authenticated user adding a passkey.
   * @returns Options for `navigator.credentials.create()`.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Post('registration/options')
  @HttpCode(200)
  registrationOptions(@CurrentUser() user: { id: string; email: string }) {
    return this.passkeyService.registrationOptions({
      id: user.id,
      name: user.email,
    });
  }

  /**
   * Verifies a registration response and saves the new credential.
   *
   * @param user - Authenticated user the options were issued for.
   * @param body - JSON from `PublicKeyCredential.toJSON()` after `create()`.
   * @returns The public id and creation time of the saved passkey.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Post('registration')
  async register(
    @CurrentUser() user: { id: string; email: string },
    @Body() body: PasskeyRegistrationResponse,
  ) {
    const passkey = await this.passkeyService.verifyRegistration(user.id, body);
    return { id: passkey.id, createdAt: passkey.createdAt };
  }

  /**
   * Lists the signed-in user's passkeys, oldest first.
   *
   * @param user - Authenticated user whose credentials should be listed.
   * @returns Public passkey metadata without public keys or counters.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Get()
  async list(@CurrentUser() user: { id: string; email: string }) {
    const passkeys = await this.passkeyService.listPasskeys(user.id);
    return passkeys.map(({ id, createdAt, lastUsedAt }) => ({
      id,
      createdAt,
      lastUsedAt,
    }));
  }

  /**
   * Removes one of the signed-in user's passkeys.
   *
   * @param user - Authenticated user owning the credential.
   * @param id - Credential id to remove.
   * @returns No content after removal is requested.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: { id: string; email: string },
    @Param('id') id: string,
  ) {
    await this.passkeyService.removePasskey(user.id, id);
  }

  /**
   * Starts a passkey sign-in for any browser.
   *
   * Without a user id the browser offers discoverable credentials it holds for
   * this site, and the service sets the browser-bound challenge cookie.
   *
   * @returns Options for `navigator.credentials.get()`.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Public()
  @Post('authentication/options')
  @HttpCode(200)
  authenticationOptions() {
    return this.passkeyService.authenticationOptions();
  }

  /**
   * Verifies an assertion and signs the matching user in.
   *
   * The operation goes through `SignInService`, so two-factor authentication
   * still applies and a user with an authenticator gets a pending session.
   *
   * @param body - JSON from `PublicKeyCredential.toJSON()` after `get()`.
   * @returns Whether a second factor is still required.
   * @throws {UnauthorizedException} When the assertion is refused.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Public()
  @Post('authentication')
  @HttpCode(200)
  async authenticate(@Body() body: PasskeyAuthenticationResponse) {
    const result = await this.passkeyService.authenticate(body);
    if (!result) {
      throw new UnauthorizedException('Passkey refused');
    }
    return { mfaRequired: result.session.mfa === 'pending' };
  }
}
