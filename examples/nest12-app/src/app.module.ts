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
const configDisabled = process.env.DISABLE_CONFIG === 'true';
const loggerDisabled = process.env.DISABLE_LOGGER === 'true';
const rateLimitDisabled = process.env.DISABLE_RATE_LIMIT === 'true';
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
    ...(configDisabled
      ? []
      : [
          XNestConfigModule.forRoot({
            schema: envSchema,
            source: process.env,
            isGlobal: true,
          }),
        ]),
    ...(loggerDisabled ? [] : [XNestLoggerModule.forRoot({ isGlobal: true })]),
    XNestRateLimitModule.forRoot({
      ...(rateLimitDisabled ? { disabled: true } : {}),
      ...rateLimitStore,
    }),
  ],
  controllers: [AppController],
  providers: rateLimitDisabled
    ? []
    : [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
