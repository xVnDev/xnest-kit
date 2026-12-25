/**
 * API key management controller.
 *
 * Exposes authenticated endpoints for creating, listing, and revoking API keys.
 * This controller uses NestJS controller routing and request handling to provide
 * account-scoped API key operations.
 *
 * @see https://docs.nestjs.com/controllers.md
 * @see https://docs.nestjs.com/security/authentication.md
 */
import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';

import {
  createApiKeySchema,
  type CreateApiKeyDto,
} from '../dto/auth.schemas.js';
import type { AuthUser } from '../interfaces/user.interface.js';
import { TypeormApiKeyProvider } from '../providers/api-key.provider.js';

/**
 * Controller that handles API key lifecycle routes under `auth/api-keys`.
 *
 * @see https://docs.nestjs.com/controllers.md
 * @see https://docs.nestjs.com/custom-decorators.md
 */
@Controller('auth/api-keys')
export class ApiKeyController {
  constructor(private readonly apiKeys: TypeormApiKeyProvider) {}

  /**
   * Creates a new API key for the currently authenticated user.
   *
   * @param user - Authenticated user resolved from the request context.
   * @param body - Validated request payload containing API key options.
   * @returns The newly created API key record, including the plaintext key when provided by the provider.
   * @see https://docs.nestjs.com/controllers.md
   * @see https://docs.nestjs.com/application/validation.md
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createApiKeySchema }) body: CreateApiKeyDto,
  ) {
    const expiresAt = body.expiresInDays
      ? new Date(Date.now() + body.expiresInDays * 24 * 60 * 60 * 1000)
      : null;
    return this.apiKeys.createForUser(user.id, body.name ?? null, expiresAt);
  }

  /**
   * Lists API keys owned by the currently authenticated user.
   *
   * @param user - Authenticated user whose API keys should be returned.
   * @returns A list of API keys belonging to the authenticated user.
   * @see https://docs.nestjs.com/controllers.md
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Get()
  async list(@CurrentUser() user: AuthUser) {
    return this.apiKeys.listForUser(user.id);
  }

  /**
   * Revokes an API key owned by the currently authenticated user.
   *
   * @param user - Authenticated user requesting revocation.
   * @param id - Identifier of the API key to revoke.
   * @returns An object indicating whether the API key was revoked.
   * @see https://docs.nestjs.com/controllers.md
   * @see https://docs.nestjs.com/security/authentication.md
   */
  @Delete(':id')
  async revoke(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return { revoked: await this.apiKeys.revoke(id, user.id) };
  }
}
