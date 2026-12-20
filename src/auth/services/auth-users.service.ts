import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PasswordHasher } from '@nestjs/authentication';

import { AuthUserEntity } from '../entities/auth-user.entity.js';
import type { AuthUser, AuthUserCredentials, CreateAuthUserInput } from '../interfaces/auth-user.interface.js';

const normalizeEmail = (email: string): string => email.trim().normalize('NFC').toLowerCase();

const toPublicUser = (row: AuthUserEntity): AuthUser => ({
  id: row.id,
  email: row.email,
  emailVerified: row.emailVerified,
  roles: row.roles ?? [],
  name: row.name ?? null,
  isActive: row.isActive,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

/** TypeORM-backed user repository/service for auth flows. */
@Injectable()
export class AuthUsersService {
  constructor(
    @InjectRepository(AuthUserEntity)
    private readonly repo: Repository<AuthUserEntity>,
    private readonly passwordHasher: PasswordHasher,
  ) {}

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

  async findById(id: string): Promise<AuthUser | null> {
    const row = await this.repo.findOne({ where: { id } });
    return row ? toPublicUser(row) : null;
  }

  async findByEmail(email: string): Promise<AuthUser | null> {
    const row = await this.repo.findOne({ where: { email: normalizeEmail(email) } });
    return row ? toPublicUser(row) : null;
  }

  async findCredentials(email: string): Promise<AuthUserCredentials | null> {
    const row = await this.repo.findOne({ where: { email: normalizeEmail(email) } });
    if (!row) return null;
    return { user: toPublicUser(row), passwordHash: row.passwordHash ?? null };
  }

  async markEmailVerified(userId: string, email: string): Promise<void> {
    await this.repo.update({ id: userId, email: normalizeEmail(email) }, { emailVerified: true });
  }

  async updateEmail(userId: string, email: string): Promise<AuthUser | null> {
    const row = await this.repo.findOne({ where: { id: userId } });
    if (!row) return null;
    row.email = normalizeEmail(email);
    row.emailVerified = false;
    return toPublicUser(await this.repo.save(row));
  }

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    await this.repo.update({ id: userId }, { passwordHash });
  }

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

  /** Verify password; returns public user or null. */
  async verifyPassword(email: string, password: string): Promise<AuthUser | null> {
    const found = await this.findCredentials(email);
    const valid = await this.passwordHasher.verify(password, found?.passwordHash);
    if (!valid || !found?.passwordHash) return null;
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.updatePasswordHash(found.user.id, await this.passwordHasher.hash(password));
    }
    return found.user;
  }
}
