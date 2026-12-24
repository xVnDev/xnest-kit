/**
 * TypeORM-backed user persistence and lookup service for authentication flows.
 *
 * This service acts as the local user store used by Nest authentication handlers
 * and providers. It normalizes emails, maps database entities to public auth users,
 * and provides credential-oriented operations such as password verification and
 * password-hash updates.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 * @see https://docs.nestjs.com/providers.md
 */
import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { UserEntity } from '../entities/user.entity.js';
import { UserIdentityEntity } from '../entities/user-identity.entity.js';
import type {
  AuthUser,
  AuthUserCredentials,
  CreateAuthUserInput,
} from '../interfaces/user.interface.js';

/**
 * Normalizes an email address for consistent storage and lookup.
 *
 * @param email - Raw email address input.
 * @returns The trimmed, NFC-normalized, lower-cased email address.
 * @see https://docs.nestjs.com/security/authentication.md
 */
const normalizeEmail = (email: string): string =>
  email.trim().normalize('NFC').toLowerCase();

/**
 * Converts a persisted user entity into the public auth user shape.
 *
 * @param row - User entity loaded from the database.
 * @returns The public authentication user object exposed to auth flows.
 * @see https://docs.nestjs.com/data/typeorm.md
 */
const toPublicUser = (row: UserEntity): AuthUser => ({
  id: row.id,
  email: row.email,
  emailVerified: row.emailVerified,
  roles: row.roles ?? [],
  name: row.name ?? null,
  isActive: row.isActive,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

/**
 * Provides user repository operations required by authentication handlers/providers.
 *
 * Responsibilities include creating users, resolving users by id/email, exposing
 * credential records for password flows, updating verification/password state, and
 * supporting OIDC-driven account creation.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */
@Injectable()
export class UsersService {
  /**
   * Creates the users service.
   *
   * @param repo - TypeORM repository for persisted user entities.
   * @param identities - Repository for external `(provider, subject)` links.
   * @see https://docs.nestjs.com/data/typeorm.md
   * @see https://docs.nestjs.com/security/authentication.md
   */
  constructor(
    @InjectRepository(UserEntity)
    private readonly repo: Repository<UserEntity>,
    @InjectRepository(UserIdentityEntity)
    private readonly identities: Repository<UserIdentityEntity>,
  ) {}

  /**
   * Creates and persists a new user record.
   *
   * Defaults are applied for verification state, roles, active status, and optional
   * profile fields. The email is normalized before storage.
   *
   * @param input - User creation input used to seed the persisted record.
   * @returns The created public user record.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async create(input: CreateAuthUserInput): Promise<AuthUser> {
    const row = this.repo.create({
      id: randomUUID(),
      email: normalizeEmail(input.email),
      passwordHash: input.passwordHash ?? null,
      emailVerified: input.emailVerified ?? false,
      roles: input.roles ?? ['customer'],
      name: input.name ?? null,
      isActive: input.isActive ?? true,
    });
    return toPublicUser(await this.repo.save(row));
  }

  /**
   * Finds a user by internal identifier.
   *
   * @param id - User identifier to look up.
   * @returns The matching public user, or `null` when not found.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async findById(id: string): Promise<AuthUser | null> {
    const row = await this.repo.findOne({ where: { id } });
    return row ? toPublicUser(row) : null;
  }

  /**
   * Finds a user by normalized email address.
   *
   * @param email - Email address to look up.
   * @returns The matching public user, or `null` when not found.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async findByEmail(email: string): Promise<AuthUser | null> {
    const row = await this.repo.findOne({
      where: { email: normalizeEmail(email) },
    });
    return row ? toPublicUser(row) : null;
  }

  /**
   * Loads credential data for password-based authentication flows.
   *
   * @param email - Email address used to locate the account.
   * @returns The public user plus stored password hash, or `null` when no user exists.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/security/encryption-and-hashing.md
   */
  async findCredentials(email: string): Promise<AuthUserCredentials | null> {
    const row = await this.repo.findOne({
      where: { email: normalizeEmail(email) },
    });
    if (!row) return null;
    return { user: toPublicUser(row), passwordHash: row.passwordHash ?? null };
  }

  /**
   * Marks a specific user/email pair as verified.
   *
   * This is the one conditional update the NestJS docs require for
   * `EmailVerificationHandler.markVerified()`: a link sent to an old address
   * verifies nothing.
   *
   * @param userId - Identifier of the user to update.
   * @param email - Email address that must still match the stored account.
   * @returns `true` when the row was updated, `false` if the user is gone or the address changed.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async markEmailVerified(userId: string, email: string): Promise<boolean> {
    const result = await this.repo.update(
      { id: userId, email: normalizeEmail(email) },
      { emailVerified: true },
    );
    return (result.affected ?? 0) > 0;
  }

  /**
   * Updates a user's email address and resets verification status.
   *
   * @param userId - Identifier of the user to update.
   * @param email - New email address to store in normalized form.
   * @returns The updated public user, or `null` if the user does not exist.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async updateEmail(userId: string, email: string): Promise<AuthUser | null> {
    const row = await this.repo.findOne({ where: { id: userId } });
    if (!row) return null;
    row.email = normalizeEmail(email);
    row.emailVerified = false;
    return toPublicUser(await this.repo.save(row));
  }

  /**
   * Replaces the stored password hash for a user.
   *
   * @param userId - Identifier of the user whose password hash should be updated.
   * @param passwordHash - New password hash to persist.
   * @returns A promise that resolves when the hash has been stored.
   * @see https://docs.nestjs.com/security/encryption-and-hashing.md
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async updatePasswordHash(
    userId: string,
    passwordHash: string,
  ): Promise<void> {
    await this.repo.update({ id: userId }, { passwordHash });
  }

  /**
   * Finds an existing user for an OIDC profile or creates one when missing.
   *
   * This helper requires an email claim because local account linkage is email-based.
   * New accounts are created without a local password and with the customer role.
   *
   * @param profile - Minimal OIDC profile data used for lookup or account creation.
   * @returns The existing or newly created public user.
   * @throws {Error} Thrown when the OIDC profile does not include an email address.
   * @see https://docs.nestjs.com/security/authentication.md
   * @see https://docs.nestjs.com/tutorials/google-login.md
   */
  async findOrCreateForOidc(profile: {
    email?: string;
    emailVerified?: boolean;
    name?: string | null;
  }): Promise<AuthUser> {
    if (!profile.email) {
      throw new Error('OIDC profile has no email');
    }
    const existing = await this.findByEmail(profile.email);
    if (existing) return existing;
    return this.create({
      email: profile.email,
      emailVerified: profile.emailVerified ?? false,
      name: profile.name ?? null,
      passwordHash: null,
      roles: ['customer'],
    });
  }

  /**
   * Finds the local user linked to an external `(provider, subject)` identity.
   *
   * OIDC providers give stable subjects, so this is the safe way to recognise a
   * returning account; email addresses can change and must not be the key.
   *
   * @param provider - Provider config key, such as `google`.
   * @param subject - Stable subject asserted by that provider.
   * @returns The linked public user, or `null` when no identity matches.
   * @see https://docs.nestjs.com/security/authentication.md#add-sign-in-with-google
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async findByIdentity(
    provider: string,
    subject: string,
  ): Promise<AuthUser | null> {
    const identity = await this.identities.findOne({
      where: { provider, providerSubject: subject },
    });
    return identity ? this.findById(identity.userId) : null;
  }

  /**
   * Links an external identity to a local user.
   *
   * The unique `(provider, subject)` index makes a conflicting link fail rather
   * than attach one provider account to two users.
   *
   * @param userId - Local user to link to.
   * @param provider - Provider config key.
   * @param subject - Stable subject asserted by that provider.
   * @returns The linked public user, or `null` if the user does not exist.
   * @see https://docs.nestjs.com/security/authentication.md#add-sign-in-with-google
   * @see https://docs.nestjs.com/data/typeorm.md
   */
  async linkIdentity(
    userId: string,
    provider: string,
    subject: string,
  ): Promise<AuthUser | null> {
    const existing = await this.identities.findOne({
      where: { provider, providerSubject: subject },
    });
    if (!existing) {
      await this.identities.insert({
        userId,
        provider,
        providerSubject: subject,
      });
    }
    return this.findById(userId);
  }
}
