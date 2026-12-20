import type { AuthUserEntity } from '../entities/auth-user.entity.js';

/** Public user shape exposed by auth APIs (no password hash). */
export type AuthUser = Pick<
  AuthUserEntity,
  'id' | 'email' | 'emailVerified' | 'roles' | 'name' | 'isActive' | 'createdAt' | 'updatedAt'
>;

/** Input for creating a local user. */
export interface CreateAuthUserInput {
  email: string;
  passwordHash?: string | null;
  emailVerified?: boolean;
  roles?: string[];
  name?: string | null;
  isActive?: boolean;
}

/** Credentials lookup result. */
export interface AuthUserCredentials {
  user: AuthUser;
  passwordHash: string | null;
}
