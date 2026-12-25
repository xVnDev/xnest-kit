/**
 * Password registration and verification following the NestJS authentication
 * tutorial's `CredentialsService` pattern.
 *
 * `register()` creates an unverified account with a scrypt hash. `verify()` checks
 * a password through `PasswordHasher`, upgrades outdated hashes while the
 * plaintext is available, and returns `null` for an unknown email or wrong
 * password so controllers can answer with one generic `401`.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/security/encryption-and-hashing.md
 * @see https://docs.nestjs.com/providers.md
 */
import { ConflictException, Injectable, Optional } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';

import type { AuthUser } from '../interfaces/user.interface.js';
import { PasswordBreachService } from './password-breach.service.js';
import { UsersService } from './users.service.js';

/**
 * Application-side credentials service for local password sign-in.
 *
 * Mirrors `CredentialsService` from the NestJS authentication docs: register a
 * user with a hashed password, and verify credentials without revealing which
 * part was wrong. Password hashes never leave the user service.
 *
 * @see https://docs.nestjs.com/security/authentication.md#add-sign-up-and-sign-in
 * @see https://docs.nestjs.com/security/encryption-and-hashing.md
 */
@Injectable()
export class CredentialsService {
  /**
   * Creates the credentials service.
   *
   * @param users - User service used to read and persist account records.
   * @param passwordHasher - Nest authentication password hasher used for secure hash/verify operations.
   * @param passwordBreach - Optional breached-password checker enabled by `passwordBreach.enabled`.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/providers.md
   */
  constructor(
    private readonly users: UsersService,
    private readonly passwordHasher: PasswordHasher,
    @Optional() private readonly passwordBreach?: PasswordBreachService,
  ) {}

  /**
   * Registers a new local password-based user.
   *
   * The method rejects duplicate emails, hashes the provided password, and creates
   * an unverified customer account suitable for email/password authentication flows.
   *
   * @param email - Email address for the new account.
   * @param password - Plain-text password to hash before storing.
   * @param name - Optional display name for the new account.
   * @returns The created public user record.
   * @throws {ConflictException} Thrown when the email is already registered.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/security/encryption-and-hashing.md
   */
  async register(
    email: string,
    password: string,
    name?: string | null,
  ): Promise<AuthUser> {
    const existing = await this.users.findByEmail(email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }
    if (this.passwordBreach) {
      await this.passwordBreach.assertNotBreached(password);
    }
    return this.users.create({
      email,
      name: name ?? null,
      passwordHash: await this.passwordHasher.hash(password),
      emailVerified: false,
      roles: ['customer'],
    });
  }

  /**
   * Verifies email/password credentials for a local sign-in attempt.
   *
   * Unknown emails are checked against a dummy hash inside `PasswordHasher`, so
   * an unknown email and a wrong password take the same time and return the
   * same `null`. A hash made with older parameters is upgraded here, the only
   * moment the plaintext password is available.
   *
   * @param email - Email address used to locate the account.
   * @param password - Plain-text password to verify against the stored hash.
   * @returns The authenticated public user, or `null` when credentials are invalid.
   * @see https://docs.nestjs.com/security/authentication.md#add-sign-up-and-sign-in
   * @see https://docs.nestjs.com/security/encryption-and-hashing.md
   */
  async verify(email: string, password: string): Promise<AuthUser | null> {
    const found = await this.users.findCredentials(email);
    const valid = await this.passwordHasher.verify(
      password,
      found?.passwordHash,
    );
    if (!valid || !found?.passwordHash) {
      return null;
    }
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.users.updatePasswordHash(
        found.user.id,
        await this.passwordHasher.hash(password),
      );
    }
    return found.user;
  }

  /**
   * Hashes a plain-text password using the configured Nest password hasher.
   *
   * @param password - Plain-text password to hash.
   * @returns A promise resolving to the generated password hash.
   * @see https://docs.nestjs.com/security/encryption-and-hashing.md
   * @see https://docs.nestjs.com/security/authentication.md
   */
  async hash(password: string): Promise<string> {
    return this.passwordHasher.hash(password);
  }
}
