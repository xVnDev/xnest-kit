import { describe, expect, it } from 'vitest';

import * as root from './index.js';

describe('root export', () => {
  it('exposes the planned subpaths without runtime side effects', () => {
    expect(Object.keys(root).sort()).toEqual([
      'auth',
      'cache',
      'common',
      'i18n',
      'integrations',
      'logger',
      'mail',
      'observe',
      'queue',
      'rateLimit',
      'security',
      'storage',
      'swagger',
      'templates',
      'typeorm',
    ]);
  });
});
