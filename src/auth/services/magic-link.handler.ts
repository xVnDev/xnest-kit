/**
 * Default Nest authentication magic-link handler implementation.
 *
 * This handler integrates with the NestJS authentication magic-link flow by
 * registering itself in the authentication registry, delivering sign-in links,
 * and resolving the account that should be authenticated for a given email.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/application/mail.md
 * @see https://docs.nestjs.com/providers.md
 */
import { Injectable, Optional } from '@nestjs/common';
import {
  AuthenticationRegistry,
  MagicLinkHandler,
  type MagicLink,
  type MagicLinkAccount,
} from '@nestjs/authentication';
import { Mailer } from '@nestjs/mail';

import { UsersService } from './users.service.js';

/**
 * Handles magic-link delivery and user resolution for passwordless authentication.
 *
 * The handler emails a magic link (and optional code) when a mailer is available.
 * `resolveUser()` returns the account stored for the proven address: it creates
 * a verified account on first use, and returns `null` for an existing account
 * whose address was never verified, which stops account pre-hijacking.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/application/mail.md
 */
@Injectable()
export class MagicLinkHandlerImpl extends MagicLinkHandler {
  /**
   * Creates the magic-link handler and registers it with Nest authentication.
   *
   * @param users - User service used to look up or create magic-link users.
   * @param mailer - Optional Nest mailer used to deliver magic-link messages.
   * @param registry - Authentication registry that receives this handler under the `magicLink` key.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/providers.md
   */
  constructor(
    private readonly users: UsersService,
    @Optional() private readonly mailer: Mailer | undefined,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('magicLink', this);
  }

  /**
   * Delivers a magic-link sign-in message to the requested email address.
   *
   * If mail delivery is not configured, the method exits quietly so applications can
   * override this handler with a custom transport.
   *
   * @param link - Magic-link payload containing the destination email, URL, and optional one-time code.
   * @returns A promise that resolves after the message is sent or skipped.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/application/mail.md
   */
  async send(link: MagicLink): Promise<void> {
    if (!this.mailer) return;
    await this.mailer.send({
      to: link.email,
      subject: 'Your sign-in link',
      text: `Sign in: ${link.url}${link.code ? `\nCode: ${link.code}` : ''}`,
      html: `<p>Sign in:</p><p><a href="${link.url}">${link.url}</a></p>${link.code ? `<p>Code: <strong>${link.code}</strong></p>` : ''}`,
    });
  }

  /**
   * Resolves the account for an address proven by a magic link.
   *
   * A first-time address gets a verified customer account. An existing account
   * whose address was never verified is refused with `null`: the link proves who
   * owns the mailbox now, not who chose the password when someone signed up first
   * (account pre-hijacking). Those users must verify or reset their address
   * first, as the NestJS docs describe.
   *
   * @param email - Normalized address the link was sent to.
   * @returns The account with its stored address, or `null` to refuse.
   * @see https://docs.nestjs.com/security/authentication.md#add-magic-link-sign-in
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async resolveUser(email: string): Promise<MagicLinkAccount | null> {
    const existing = await this.users.findByEmail(email);
    if (existing) {
      if (!existing.emailVerified) {
        return null;
      }
      return { id: existing.id, email: existing.email };
    }
    const created = await this.users.create({
      email,
      emailVerified: true,
      roles: ['customer'],
    });
    return { id: created.id, email: created.email };
  }
}
