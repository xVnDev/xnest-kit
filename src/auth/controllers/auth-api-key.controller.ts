import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';

import { createApiKeySchema, type CreateApiKeyDto } from '../dto/auth.schemas.js';
import type { AuthUser } from '../interfaces/auth-user.interface.js';
import { ApiKeyAuthProvider } from '../providers/api-key-auth.provider.js';

@Controller('auth/api-keys')
export class AuthApiKeyController {
  constructor(private readonly apiKeys: ApiKeyAuthProvider) {}

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body({ schema: createApiKeySchema }) body: CreateApiKeyDto) {
    const expiresAt = body.expiresInDays
      ? new Date(Date.now() + body.expiresInDays * 24 * 60 * 60 * 1000)
      : null;
    return this.apiKeys.createForUser(user.id, body.name ?? null, expiresAt);
  }

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    return this.apiKeys.listForUser(user.id);
  }

  @Delete(':id')
  async revoke(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return { revoked: await this.apiKeys.revoke(id, user.id) };
  }
}
