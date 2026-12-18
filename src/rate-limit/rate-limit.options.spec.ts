import { describe, expect, it } from 'vitest';

import { throttleConfig } from './index.js';

describe('throttleConfig', () => {
  it('returns default throttler options', () => {
    expect(throttleConfig.throttlers).toEqual([
      { name: 'default', ttl: 60_000, limit: 60 },
    ]);
    expect(throttleConfig()).toEqual({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 60 }],
    });
  });

  it('builds custom throttler options', () => {
    expect(throttleConfig({ name: 'api', ttl: 1000, limit: 10 })).toEqual({
      throttlers: [{ name: 'api', ttl: 1000, limit: 10 }],
    });
  });

  it('uses provided throttlers array', () => {
    const throttlers = [{ name: 'short', ttl: 1000, limit: 1 }];
    expect(throttleConfig(throttlers)).toEqual({ throttlers });
  });
});
