/**
 * TypeORM entity for OpenID Connect login transactions.
 *
 * Each row holds the PKCE verifier, nonce and optional link target keyed by
 * `state`, so the callback can only finish a login started in this browser.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * A pending OIDC transaction consumed once by the OIDC state store.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
@Entity({ name: 'auth_oidc_states' })
export class OidcStateEntity {
  /** State value matched against the browser's `oidc_tx` cookie. */
  @PrimaryColumn({ type: 'varchar', length: 128 })
  state!: string;

  /** Provider config key that started the login. */
  @Column({ type: 'varchar', length: 100 })
  provider!: string;

  /** PKCE code verifier kept server-side for the token exchange. */
  @Column({ type: 'varchar', length: 256 })
  codeVerifier!: string;

  /** OIDC nonce checked on the ID token. */
  @Column({ type: 'varchar', length: 256, nullable: true })
  nonce!: string | null;

  /** Relative post-login redirect path. */
  @Column({ type: 'text', nullable: true })
  redirectTo!: string | null;

  /** Signed-in user for a connect-provider link flow. */
  @Column({ type: 'varchar', length: 128, nullable: true })
  linkToUserId!: string | null;

  /** Extra link-flow data, such as the session id to re-check on callback. */
  @Column({ type: 'jsonb', nullable: true })
  metadata!: Record<string, unknown> | null;

  /** When the transaction was created. */
  @Column({ type: 'timestamptz' })
  createdAt!: Date;

  /** Expiry used by the service and by store cleanup. */
  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt!: Date;
}
