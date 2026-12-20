import { Controller, Get, Param, Query, Redirect } from '@nestjs/common';
import { OidcService, Public } from '@nestjs/authentication';

@Public()
@Controller('auth/oidc')
export class AuthOidcController {
  constructor(private readonly oidc: OidcService) {}

  @Get(':provider/login')
  @Redirect()
  async login(
    @Param('provider') provider: string,
    @Query('redirectTo') redirectTo?: string,
    @Query('link') link?: string,
  ) {
    return this.oidc.start(provider, { redirectTo, link: link === 'true' });
  }

  @Get(':provider/callback')
  @Redirect()
  async callback(@Param('provider') provider: string, @Query() query: Record<string, string>) {
    return this.oidc.finish(provider, query);
  }
}
