import type {
  ThrottlerModuleOptions,
  ThrottlerOptions,
} from '@nestjs/throttler';

const throttlers: ThrottlerOptions[] = [
  { name: 'default', ttl: 60_000, limit: 60 },
];

export const throttleConfig = Object.assign(
  (
    input: ThrottlerOptions | readonly ThrottlerOptions[] = throttlers,
  ): ThrottlerModuleOptions => ({
    throttlers: Array.isArray(input) ? [...input] : [input],
  }),
  { throttlers },
);
