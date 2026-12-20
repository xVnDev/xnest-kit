import { Inject, Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { ApiKeyProvider, AuthenticationRegistry, type ApiKeyRecord } from '@nestjs/authentication';

import { XNEST_AUTH_OPTIONS } from '../auth.constants.js';
import type { ResolvedXNestAuthModuleOptions } from '../auth.options.js';
import { ApiKeyEntity } from '../entities/api-key.entity.js';
import type { AuthUser } from '../interfaces/auth-user.interface.js';
import { AuthUsersService } from '../services/auth-users.service.js';

/** API key credential provider backed by TypeORM. */
@Injectable()
export class ApiKeyAuthProvider extends ApiKeyProvider<AuthUser> {
  constructor(
    @InjectRepository(ApiKeyEntity)
    private readonly repo: Repository<ApiKeyEntity>,
    private readonly users: AuthUsersService,
    registry: AuthenticationRegistry,
    @Optional() @Inject(XNEST_AUTH_OPTIONS) options?: ResolvedXNestAuthModuleOptions,
  ) {
    super({
      prefix: options?.apiKey?.prefix ?? 'xnk',
      realm: options?.apiKey?.realm ?? 'api',
    });
    registry.registerProvider(this);
  }

  protected async findKey(id: string): Promise<ApiKeyRecord<AuthUser> | null> {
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

  /** Create and persist a new API key; returns plaintext key once. */
  async createForUser(userId: string, name?: string | null, expiresAt?: Date | null) {
    const generated = this.generate();
    await this.repo.insert({
      id: generated.id,
      userId,
      hash: generated.hash,
      name: name ?? null,
      expiresAt: expiresAt ?? null,
      revokedAt: null,
    });
    return { ...generated, userId, name: name ?? null, expiresAt: expiresAt ?? null };
  }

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

  async revoke(id: string, userId: string): Promise<boolean> {
    const res = await this.repo.update(
      { id, userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
    return (res.affected ?? 0) > 0;
  }
}
