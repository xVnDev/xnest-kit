import { Injectable, Optional } from '@nestjs/common';
import {
  AuthenticationRegistry,
  MagicLinkHandler,
  type MagicLink,
  type MagicLinkAccount,
} from '@nestjs/authentication';
import { Mailer } from '@nestjs/mail';


import { AuthUsersService } from './auth-users.service.js';

/** Default magic-link handler: resolves/creates user and optionally mails link. */
@Injectable()
export class AuthMagicLinkHandler extends MagicLinkHandler {
  constructor(
    private readonly users: AuthUsersService,
    @Optional() private readonly mailer: Mailer | undefined,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('magicLink', this);
  }

  async send(link: MagicLink): Promise<void> {
    if (!this.mailer) return;
    await this.mailer.send({
      to: link.email,
      subject: 'Your sign-in link',
      text: `Sign in: ${link.url}${link.code ? `\nCode: ${link.code}` : ''}`,
      html: `<p>Sign in:</p><p><a href="${link.url}">${link.url}</a></p>${link.code ? `<p>Code: <strong>${link.code}</strong></p>` : ''}`,
    });
  }

  async resolveUser(email: string): Promise<MagicLinkAccount | null> {
    const existing = await this.users.findByEmail(email);
    if (existing) return { id: existing.id, email: existing.email };
    // Default behavior: auto-create verified account for magic-link sign-in.
    const created = await this.users.create({ email, emailVerified: true, roles: ['customer'] });
    return { id: created.id, email: created.email };
  }
}
