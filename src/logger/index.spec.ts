import type { ConsoleLoggerOptions } from '@nestjs/common';
import { ConsoleLogger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { loggerConfig } from './index.js';

const formatterDefaults = {
  colors: true,
  timestamp: true,
  forceConsole: false,
  compact: false,
  maxArrayLength: 100,
  maxStringLength: 10_000,
  sorted: false,
  depth: 5,
  showHidden: false,
  breakLength: Infinity,
  structuredParams: true,
  flattenParams: false,
} as const;

function redactPaths(
  redact: ConsoleLoggerOptions['redact'],
): readonly string[] {
  return Array.isArray(redact) ? redact : (redact?.paths ?? []);
}

function redactCensor(
  redact: ConsoleLoggerOptions['redact'],
): string | undefined {
  return Array.isArray(redact) ? undefined : redact?.censor;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('loggerConfig', () => {
  it('works as a function and as ConsoleLogger options', () => {
    expect(typeof loggerConfig).toBe('function');
    expect(loggerConfig.json).toBe(process.env.NODE_ENV === 'production');
    for (const [key, value] of Object.entries(formatterDefaults)) {
      expect((loggerConfig as unknown as Record<string, unknown>)[key]).toBe(
        value,
      );
    }
    expect(redactPaths(loggerConfig.redact)).toContain('password');
    expect(() => new ConsoleLogger(loggerConfig)).not.toThrow();
  });

  it('enables json only in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(loggerConfig().json).toBe(true);

    vi.stubEnv('NODE_ENV', 'development');
    expect(loggerConfig().json).toBe(false);

    vi.stubEnv('NODE_ENV', undefined);
    expect(loggerConfig().json).toBe(false);
  });

  it('honors an explicit json value over the environment', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(loggerConfig({ json: false }).json).toBe(false);

    vi.stubEnv('NODE_ENV', 'development');
    expect(loggerConfig({ json: true }).json).toBe(true);
  });

  it('applies formatter defaults and honors overrides', () => {
    expect(loggerConfig()).toMatchObject(formatterDefaults);

    expect(
      loggerConfig({
        colors: false,
        timestamp: false,
        forceConsole: true,
        compact: true,
        maxArrayLength: 0,
        maxStringLength: 0,
        sorted: true,
        depth: 10,
        showHidden: true,
        breakLength: 80,
        structuredParams: false,
        flattenParams: true,
      }),
    ).toMatchObject({
      colors: false,
      timestamp: false,
      forceConsole: true,
      compact: true,
      maxArrayLength: 0,
      maxStringLength: 0,
      sorted: true,
      depth: 10,
      showHidden: true,
      breakLength: 80,
      structuredParams: false,
      flattenParams: true,
    });
  });

  it('merges default redacted fields with custom ones without duplicates', () => {
    const resolved = loggerConfig({
      redact: { paths: ['password', 'user.ssn'], censor: '***' },
    });

    expect(redactPaths(resolved.redact)).toEqual(
      expect.arrayContaining(['password', 'user.ssn', 'authorization']),
    );
    expect(
      redactPaths(resolved.redact).filter((path) => path === 'password'),
    ).toHaveLength(1);
    expect(redactCensor(resolved.redact)).toBe('***');
  });

  it('accepts redact overrides as an array and drops blank paths', () => {
    const resolved = loggerConfig({ redact: ['custom', '  '] });

    expect(redactPaths(resolved.redact)).toEqual(
      expect.arrayContaining(['custom', 'token']),
    );
    expect(redactPaths(resolved.redact)).not.toContain('  ');
    expect(redactCensor(resolved.redact)).toBe('[REDACTED]');
  });

  it('passes other ConsoleLogger options through', () => {
    expect(
      loggerConfig({ context: 'App', logLevels: ['error'] }),
    ).toMatchObject({
      context: 'App',
      logLevels: ['error'],
    });
  });
});
