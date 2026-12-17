import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import {
  createPresetEnvSchema,
  XNestConfigModule,
  XNestLoggerModule,
} from 'xnest-kit';
import { XNestRateLimitModule } from 'xnest-kit/rate-limit';
import { AppController } from './app.controller.js';

const envSchema = createPresetEnvSchema();
const rateLimitStore = process.env.RATE_LIMIT_REDIS_URL
  ? {
      store: {
        type: 'redis' as const,
        url: process.env.RATE_LIMIT_REDIS_URL,
      },
    }
  : {};

@Module({
  imports: [
    XNestConfigModule.forRoot({
      schema: envSchema,
      source: process.env,
      isGlobal: true,
    }),
    XNestLoggerModule.forRoot({ isGlobal: true }),
    XNestRateLimitModule.forRoot(rateLimitStore),
  ],
  controllers: [AppController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
