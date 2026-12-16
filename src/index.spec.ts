import { describe, expect, it } from 'vitest';

import * as root from './index.js';

describe('root export', () => {
  it('exposes the planned subpaths without runtime side effects', () => {
    expect(Object.keys(root)).toEqual(
      expect.arrayContaining([
        'XNEST_MODULE_OPTIONS',
        'defineXNestAsyncModuleOptions',
        'defineXNestModuleOptions',
        'config',
        'core',
        'logger',
        'securityHeaders',
        'rateLimit',
      ]),
    );
  });
});
