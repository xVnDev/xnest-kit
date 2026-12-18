/**
 * Smoke app module.
 *
 * Rate limiting uses Nest's own `ThrottlerModule` with xnest-kit's
 * `throttleConfig`; the package no longer exports an `XNestRateLimitModule`.
 */
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { throttleConfig } from 'xnest-kit/rate-limit';

import { AppController } from './app.controller.js';

const rateLimitDisabled = process.env.DISABLE_RATE_LIMIT === 'true';

@Module({
  imports: rateLimitDisabled ? [] : [ThrottlerModule.forRoot(throttleConfig())],
  controllers: [AppController],
  providers: rateLimitDisabled
    ? []
    : [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
