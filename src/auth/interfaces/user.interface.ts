/**
 * Public user contracts used by `xnest-kit/auth` services and handlers.
 *
 * These types deliberately expose only safe user fields and keep password
 * hashes inside credential lookup results for password verification.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/encryption-and-hashing.md
 * @see https://docs.nestjs.com/security/authorization.md
 */

import type { UserEntity } from '../entities/user.entity.js';

/**
 * Public user shape exposed by auth APIs.
 *
 * Does not include the password hash, so it is safe to return from controllers
 * or attach to the authenticated request as `req.user`.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/custom-decorators.md
 */
export type AuthUser = Pick<
  UserEntity,
  | 'id'
  | 'email'
  | 'emailVerified'
  | 'roles'
  | 'name'
  | 'isActive'
  | 'createdAt'
  | 'updatedAt'
>;

/**
 * Input for creating a local user from a repository or an auth handler.
 *
 * Prefer passing an already-hashed password via `passwordHash`; password
 * hashing itself is performed by `PasswordHasher` from
 * `@nestjs/authentication`.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/encryption-and-hashing.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
export interface CreateAuthUserInput {
  /** Normalized email address for the account. */
  email: string;
  /** Optional stored password hash; `null` for passwordless/OIDC-only users. */
  passwordHash?: string | null;
  /** Whether the address has been verified. Defaults to `false`. */
  emailVerified?: boolean;
  /** Roles assigned to the user; defaults to `['customer']` in the built-in service. */
  roles?: string[];
  /** Optional display name. */
  name?: string | null;
  /** Whether the account is allowed to sign in. Defaults to `true`. */
  isActive?: boolean;
}

/**
 * Credentials lookup result returned by the user repository service.
 *
 * Keeps the password hash out of {@link AuthUser} while still allowing
 * verification by `PasswordHasher`.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/encryption-and-hashing.md
 */
export interface AuthUserCredentials {
  /** Public user without sensitive fields. */
  user: AuthUser;
  /** Stored password hash, or `null` when the user has no local password. */
  passwordHash: string | null;
}
