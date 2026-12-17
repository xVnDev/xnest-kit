import { XNestRateLimitModule } from './rate-limit.module.js';

export { XNestRateLimitModule } from './rate-limit.module.js';
export {
  DEFAULT_RATE_LIMIT_LIMIT,
  DEFAULT_RATE_LIMIT_NAME,
  DEFAULT_RATE_LIMIT_TTL_MS,
  resolveRateLimitOptions,
  toThrottlerModuleOptions,
} from './rate-limit.options.js';
export type {
  ResolvedRateLimitOptions,
  XNestRateLimitModuleAsyncOptions,
  XNestRateLimitOptions,
  XNestRateLimitRedisStoreOptions,
  XNestRateLimitStoreOptions,
} from './rate-limit.options.js';

export const forRoot = XNestRateLimitModule.forRoot.bind(XNestRateLimitModule);
export const forRootAsync =
  XNestRateLimitModule.forRootAsync.bind(XNestRateLimitModule);
export const register = forRoot;
