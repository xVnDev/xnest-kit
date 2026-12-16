import { describe, expect, it } from 'vitest';

import * as root from './index.js';

describe('root export', () => {
  it('imports the public API without runtime side effects', () => {
    expect(Object.keys(root)).toEqual([]);
  });
});
