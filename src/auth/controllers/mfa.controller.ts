/**
 * Multi-factor authentication (MFA) controller.
 *
 * Exposes endpoints for enrolling MFA, confirming enrollment, and verifying MFA
 * challenges during sign-in. It uses NestJS controllers and authentication
 * services for session-aware MFA operations.
 *
 * @see https://docs.nestjs.com/controllers.md
 * @see https://docs.nestjs.com/security/authentication.md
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
  Authenticate,
  CurrentUser,
  MfaService,
  Public,
  SignInService,
} from '@nestjs/authentication';

import type { AuthUser } from '../interfaces/user.interface.js';
import {
  confirmMfaSchema,
  mfaCodeSchema,
  type ConfirmMfaDto,
  type MfaCodeDto,
} from '../dto/auth.schemas.js';

/**
 * Controller that manages MFA enrollment and verification routes.
 *
 * @see https://docs.nestjs.com/controllers.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
@Controller('auth/mfa')
export class MfaController {
  constructor(
    private readonly mfa: MfaService,
    private readonly signIn: SignInService,
  ) {}

  /**
   * Starts MFA enrollment for the authenticated user.
   *
   * @param user - Authenticated user enrolling an MFA factor.
   * @returns Enrollment data needed to configure the MFA authenticator.
   * @see https://docs.nestjs.com/controllers.md
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Post('enroll')
  async enroll(@CurrentUser() user: AuthUser) {
    // accountName defaults to email; app can provide custom controller if needed
    return this.mfa.enroll(user.id, user.email);
  }

  /**
   * Stages a replacement authenticator, for example after a new phone.
   *
   * The current authenticator keeps working until `confirm()` receives a code
   * from the new one. Requiring a verified second factor stops a stolen
   * password from swapping in another authenticator.
   *
   * @param user - Authenticated user replacing their authenticator.
   * @returns Enrollment data for the replacement authenticator.
   * @see https://docs.nestjs.com/security/authentication.md#add-two-factor-authentication
   */
  @Authenticate({ mfa: true })
  @Post('replace')
  replace(@CurrentUser() user: AuthUser) {
    return this.mfa.enroll(user.id, user.email, { replace: true });
  }

  /**
   * Confirms MFA enrollment using a code from the authenticator.
   *
   * A successful code also upgrades this browser's session to a verified one,
   * then the one-time recovery codes are returned.
   *
   * @param user - Authenticated user confirming MFA enrollment.
   * @param body - Validated payload containing the MFA confirmation code.
   * @returns The generated recovery codes, shown only once.
   * @throws {UnauthorizedException} When the code is invalid.
   * @see https://docs.nestjs.com/security/authentication.md#add-two-factor-authentication
   */
  @Post('confirm')
  @HttpCode(200)
  async confirm(
    @CurrentUser() user: AuthUser,
    @Body({ schema: confirmMfaSchema }) body: ConfirmMfaDto,
  ) {
    const confirmed = await this.signIn.confirmMfa(user.id, body.code);
    if (!confirmed) {
      throw new UnauthorizedException('Invalid code');
    }
    return { recoveryCodes: await this.mfa.generateRecoveryCodes(user.id) };
  }

  /**
   * Completes a sign-in that is waiting for its second factor.
   *
   * This route is public: a pending session counts as signed in nowhere, and
   * `completeMfa()` reads the session cookie itself. Exactly one code or
   * recovery code is accepted.
   *
   * @param body - Validated payload containing an MFA code or recovery code.
   * @returns The session's new MFA state.
   * @throws {UnauthorizedException} When the code or recovery code is invalid.
   * @see https://docs.nestjs.com/security/authentication.md#add-two-factor-authentication
   */
  @Public()
  @Post('verify')
  @HttpCode(200)
  async verify(@Body({ schema: mfaCodeSchema }) body: MfaCodeDto) {
    const issued = await this.signIn.completeMfa({
      ...(body.code ? { code: body.code } : {}),
      ...(body.recoveryCode ? { recoveryCode: body.recoveryCode } : {}),
    });
    if (!issued) {
      throw new UnauthorizedException('Invalid code');
    }
    return { mfa: issued.session.mfa };
  }
}
