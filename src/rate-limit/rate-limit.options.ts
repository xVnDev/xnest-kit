import type {
  ThrottlerModuleOptions,
  ThrottlerOptions,
} from '@nestjs/throttler';

/** Default throttler: 60 requests per minute for the `default` name. */
const throttlers: ThrottlerOptions[] = [
  { name: 'default', ttl: 60_000, limit: 60 },
];

/**
 * Ready-to-use `ThrottlerModule.forRoot()` options, also callable as a factory.
 *
 * The static `throttlers` value allows 60 requests per 60 seconds. Call the
 * config with one `ThrottlerOptions` or an array of them to replace that
 * default; the result is always a plain `ThrottlerModuleOptions` object. No
 * external store, cache adapter or module wrapper is configured — Nest's own
 * in-memory throttler storage applies. Register `ThrottlerGuard` separately
 * (globally or per route) to enforce the limits.
 *
 * @example
 * ```ts
 * import { APP_GUARD } from '@nestjs/core';
 * import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
 * import { throttleConfig } from 'xnest-kit/rate-limit';
 *
 * @Module({
 *   imports: [ThrottlerModule.forRoot(throttleConfig())],
 *   providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
 * })
 * export class AppModule {}
 * ```
 *
 * @see https://docs.nestjs.com/security/rate-limiting
 */
export const throttleConfig = Object.assign(
  (
    input: ThrottlerOptions | readonly ThrottlerOptions[] = throttlers,
  ): ThrottlerModuleOptions => ({
    throttlers: Array.isArray(input) ? [...input] : [input],
  }),
  { throttlers },
);
