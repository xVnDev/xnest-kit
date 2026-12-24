/**
 * Session management controller from the NestJS authentication docs.
 *
 * Customers can list and revoke their devices, sign out of this browser and
 * sign out everywhere. `sign-out` is public so a session still waiting for its
 * second factor can be ended too.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/http/session.md
 * @see https://docs.nestjs.com/controllers.md
 */

import {
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import {
  CurrentSession,
  CurrentUser,
  Public,
  type SessionRecord,
  SessionService,
  SignInService,
} from '@nestjs/authentication';

/**
 * Controller mounted at `auth` for session lifecycle routes.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/http/session.md
 */
@Controller('auth')
export class SessionsController {
  /**
   * Creates the controller with session and sign-in services.
   *
   * @param sessionService - Reads and revokes stored sessions.
   * @param signInService - Ends the current browser's session.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  constructor(
    private readonly sessionService: SessionService,
    private readonly signInService: SignInService,
  ) {}

  /**
   * Lists the signed-in user's live sessions, marking the current one.
   *
   * Session ids are hashes of the cookie tokens, so showing them to their
   * owner cannot reveal a usable cookie.
   *
   * @param userId - Authenticated user whose sessions should be listed.
   * @param current - Session for this browser.
   * @returns Public session metadata with a `current` flag.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Get('sessions')
  async list(
    @CurrentUser('id') userId: string,
    @CurrentSession() current: SessionRecord,
  ) {
    const sessions = await this.sessionService.list(userId);
    return sessions.map(({ id, createdAt, lastActiveAt, metadata }) => ({
      id,
      createdAt,
      lastActiveAt,
      userAgent: metadata?.userAgent ?? null,
      current: id === current.id,
    }));
  }

  /**
   * Revokes one of the user's sessions.
   *
   * The user id is passed to the service, so an id taken from the URL cannot
   * end another customer's session.
   *
   * @param userId - Authenticated user owning the session.
   * @param id - Session id to revoke.
   * @returns No content when the session was ended.
   * @throws {NotFoundException} When the session does not belong to the user.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Delete('sessions/:id')
  @HttpCode(204)
  async revoke(@CurrentUser('id') userId: string, @Param('id') id: string) {
    if (!(await this.sessionService.revoke(id, { userId }))) {
      throw new NotFoundException();
    }
  }

  /**
   * Ends the session in this browser's cookie.
   *
   * A bearer token has no cookie to clear, so `signOut()` returns `false` and
   * the route answers `401`. The route is public to allow a pending MFA session
   * to sign out.
   *
   * @returns No content when the browser's session was ended.
   * @throws {UnauthorizedException} When there is no session cookie.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Public()
  @Post('sign-out')
  @HttpCode(204)
  async signOut() {
    if (!(await this.signInService.signOut())) {
      throw new UnauthorizedException();
    }
  }

  /**
   * Ends every session and refresh-token family of the signed-in user.
   *
   * Access tokens already issued stay valid until they expire, which is why
   * they are short-lived.
   *
   * @param userId - Authenticated user whose sessions should be ended.
   * @returns No content after all sessions are revoked.
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Post('sign-out-everywhere')
  @HttpCode(204)
  async signOutEverywhere(@CurrentUser('id') userId: string) {
    await this.signInService.signOutEverywhere(userId);
  }
}
