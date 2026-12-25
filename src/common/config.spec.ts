import { describe, expect, it } from 'vitest';

import type { ConfigNamespace } from './config.js';
import { createConfigNamespace, withDefaultNamespace } from './config.js';

describe('createConfigNamespace', () => {
  it('creates a callable registerAs namespace', () => {
    const namespace = createConfigNamespace('sample', () => ({ ok: true }));

    expect(namespace()).toEqual({ ok: true });
    expect(namespace.KEY).toBe('CONFIGURATION(sample)');
    expect(namespace.asProvider()).toMatchObject({
      inject: [namespace.KEY],
      useFactory: expect.any(Function),
    });
  });
});

describe('withDefaultNamespace', () => {
  it('copies non-enumerable descriptors from a registerAs namespace', () => {
    const resolver = (() => ({
      source: 'default',
    })) as unknown as () => ConfigNamespace<any>;
    const namespace = createConfigNamespace('default', () => ({ ok: true }));

    const result = withDefaultNamespace(resolver, namespace);

    expect(result.KEY).toBe('CONFIGURATION(default)');
    expect(Object.getOwnPropertyDescriptor(result, 'KEY')?.enumerable).toBe(
      false,
    );
    expect(result()).toEqual({ source: 'default' });
  });

  it('skips missing descriptors on a plain namespace object', () => {
    const resolver = (() => ({
      source: 'default',
    })) as unknown as () => ConfigNamespace<any>;
    const namespace = { KEY: 'plain' } as unknown as ConfigNamespace<any>;

    const result = withDefaultNamespace(resolver, namespace);

    expect(result.KEY).toBe('plain');
    expect(result()).toEqual({ source: 'default' });
  });
});
