/**
 * TypeORM-backed implementation of the NestJS API key credential provider.
 *
 * @see https://docs.nestjs.com/security/authentication.md
 * @see https://docs.nestjs.com/data/typeorm.md
 */

import { Inject, Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import {
  ApiKeyProvider,
  AuthenticationRegistry,
  type ApiKeyRecord,
} from '@nestjs/authentication';

import { XNEST_AUTH_OPTIONS } from '../auth.constants.js';
import type { ResolvedXNestAuthModuleOptions } from '../auth.options.js';
import { ApiKeyEntity } from '../entities/api-key.entity.js';
import type { AuthUser } from '../interfaces/user.interface.js';
import { UsersService } from '../services/users.service.js';

/**
 * API key credential provider backed by TypeORM, following `ApiKeyAuth` from
 * the NestJS authentication docs.
 *
 * A key has the form `<prefix>_<id>_<secret>`; the base provider compares the
 * SHA-256 of the whole key with the stored hash and checks expiry. This class
 * only looks up the id in `auth_api_keys` and resolves the owning user.
 * Registered third in the provider chain (order `2`).
 *
 * @see https://docs.nestjs.com/security/authentication.md#issue-api-keys-to-partners
 * @see https://docs.nestjs.com/data/typeorm.md
 */
@Injectable()
export class TypeormApiKeyProvider extends ApiKeyProvider<AuthUser> {
  /**
   * Creates the provider and registers it with the authentication registry.
   *
   * @param repo - Repository for persisted API key rows.
   * @param users - User service used to resolve the key owner.
   * @param registry - Authentication registry for this provider chain.
   * @param options - xnest-kit auth options supplying the key prefix and realm.
   * @see https://docs.nestjs.com/security/authentication.md#issue-api-keys-to-partners
   */
  constructor(
    @InjectRepository(ApiKeyEntity)
    private readonly repo: Repository<ApiKeyEntity>,
    private readonly users: UsersService,
    registry: AuthenticationRegistry,
    @Optional()
    @Inject(XNEST_AUTH_OPTIONS)
    options?: ResolvedXNestAuthModuleOptions,
  ) {
    super({
      prefix: options?.apiKey?.prefix ?? 'xnk',
      realm: options?.apiKey?.realm ?? 'api',
    });
    registry.registerProvider(this, { order: 2 });
  }

  /**
   * Finds a key by its public id, as required by `ApiKeyProvider.findKey()`.
   *
   * Revoked, expired and deleted keys, and keys whose owner is gone or inactive,
   * resolve to `null` so the base provider answers `401`.
   *
   * @param id - Public id part of the presented key.
   * @returns The stored hash, owning user and expiry, or `null`.
   * @see https://docs.nestjs.com/security/authentication.md#issue-api-keys-to-partners
   */
  async findKey(id: string): Promise<ApiKeyRecord<AuthUser> | null> {
    const row = await this.repo.findOne({
      where: { id, revokedAt: IsNull() },
    });
    if (!row) return null;
    if (row.expiresAt && row.expiresAt.getTime() <= Date.now()) return null;
    const user = await this.users.findById(row.userId);
    if (!user || !user.isActive) return null;
    return {
      hash: row.hash,
      user,
      expiresAt: row.expiresAt,
    };
  }

  /**
   * Generates and persists a new key for a user.
   *
   * The plaintext key is returned only here; the table stores its id and hash.
   *
   * @param userId - Owner of the new key.
   * @param name - Optional label shown in management screens.
   * @param expiresAt - Optional expiry; `null` means no expiry.
   * @returns The generated key, its id, hash and metadata.
   * @see https://docs.nestjs.com/security/authentication.md#issue-api-keys-to-partners
   */
  async createForUser(
    userId: string,
    name?: string | null,
    expiresAt?: Date | null,
  ) {
    const generated = this.generate();
    await this.repo.insert({
      id: generated.id,
      userId,
      hash: generated.hash,
      name: name ?? null,
      expiresAt: expiresAt ?? null,
      revokedAt: null,
    });
    return {
      ...generated,
      userId,
      name: name ?? null,
      expiresAt: expiresAt ?? null,
    };
  }

  /**
   * Lists a user's active keys without exposing their hashes.
   *
   * @param userId - Owner whose keys should be listed.
   * @returns Public key metadata, newest first.
   * @see https://docs.nestjs.com/security/authentication.md#issue-api-keys-to-partners
   */
  async listForUser(userId: string) {
    return this.repo.find({
      where: { userId, revokedAt: IsNull() },
      order: { createdAt: 'DESC' },
      select: {
        id: true,
        userId: true,
        name: true,
        expiresAt: true,
        createdAt: true,
        revokedAt: true,
      },
    });
  }

  /**
   * Revokes a key owned by a user; another user's key is not affected.
   *
   * @param id - Public id of the key to revoke.
   * @param userId - Owner of the key.
   * @returns `true` when an active key was revoked.
   * @see https://docs.nestjs.com/security/authentication.md#issue-api-keys-to-partners
   */
  async revoke(id: string, userId: string): Promise<boolean> {
    const res = await this.repo.update(
      { id, userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
    return (res.affected ?? 0) > 0;
  }
}
