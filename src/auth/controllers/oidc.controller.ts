/**
 * OpenID Connect (OIDC) authentication controller.
 *
 * Starts OIDC login redirects and handles provider callbacks.
 * It uses NestJS controller routing and redirect responses to integrate external
 * identity providers into the authentication flow.
 *
 * @see https://docs.nestjs.com/controllers.md
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/tutorials/google-login.md
 */
import { Controller, Get, Param, Query, Redirect } from '@nestjs/common';
import { OidcService, Public } from '@nestjs/authentication';

/**
 * Controller that handles public OIDC login and callback routes.
 *
 * @see https://docs.nestjs.com/controllers.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
@Public()
@Controller('auth/oidc')
export class OidcController {
  constructor(private readonly oidc: OidcService) {}

  /**
   * Starts an OIDC login flow for the selected provider.
   *
   * @param provider - OIDC provider key from the route parameter.
   * @param redirectTo - Optional URL to return to after authentication completes.
   * @param link - Optional flag indicating whether the flow should link an account.
   * @returns A redirect instruction for the external OIDC provider.
   * @see https://docs.nestjs.com/controllers.md
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/tutorials/google-login.md
   */
  @Get(':provider/login')
  @Redirect()
  async login(
    @Param('provider') provider: string,
    @Query('redirectTo') redirectTo?: string,
    @Query('link') link?: string,
  ) {
    return this.oidc.start(provider, { redirectTo, link: link === 'true' });
  }

  /**
   * Completes an OIDC login flow when the provider redirects back.
   *
   * @param provider - OIDC provider key from the route parameter.
   * @param query - Callback query parameters returned by the OIDC provider.
   * @returns A redirect instruction to continue the application flow after login.
   * @see https://docs.nestjs.com/controllers.md
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/tutorials/google-login.md
   */
  @Get(':provider/callback')
  @Redirect()
  async callback(
    @Param('provider') provider: string,
    @Query() query: Record<string, string>,
  ) {
    return this.oidc.finish(provider, query);
  }
}
