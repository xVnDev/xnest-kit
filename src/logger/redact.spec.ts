import type { DestinationStream } from 'pino';
import { describe, expect, it, vi } from 'vitest';

import { resolveLoggerOptions } from './logger.options.js';
import {
  createRedactOptions,
  DEFAULT_REDACT_PATHS,
  mergeRedactPaths,
} from './redact.js';
import { createPinoLogger } from './logger.service.js';

describe('logger redaction', () => {
  it('redacts credential-like keys by default and merges extras once', () => {
    const paths = mergeRedactPaths(['user.ssn', 'password', '']);

    expect(paths).toContain('user.ssn');
    expect(paths.filter((path) => path === 'password')).toHaveLength(1);
    expect(paths).not.toContain('');
    expect(createRedactOptions(['user.ssn'])).toEqual({
      paths: [...paths.filter((path) => path !== 'user.ssn'), 'user.ssn'],
      censor: '[Redacted]',
    });
  });

  it('keeps sensitive values out of pino output', () => {
    const write = vi.fn();
    const destination = { write } as unknown as DestinationStream;
    const options = resolveLoggerOptions(
      { level: 'debug', redact: ['user.ssn'] },
      { NODE_ENV: 'test' },
    );
    const logger = createPinoLogger(options, destination);

    logger.info(
      {
        password: 'top-secret',
        token: 'token-secret',
        authorization: 'Bearer secret',
        cookie: 'session=secret',
        user: { password: 'nested-secret', ssn: 'ssn-secret' },
      },
      'sensitive event',
    );

    const output = write.mock.calls.map(([chunk]) => String(chunk)).join('');
    for (const secret of [
      'top-secret',
      'token-secret',
      'Bearer secret',
      'session=secret',
      'nested-secret',
      'ssn-secret',
    ]) {
      expect(output).not.toContain(secret);
    }
    expect(output).toContain('[Redacted]');
    expect(output).toContain('sensitive event');
  });

  it('exposes a stable default path list', () => {
    expect(DEFAULT_REDACT_PATHS).toContain('req.headers.authorization');
    expect(DEFAULT_REDACT_PATHS).toContain('headers.cookie');
  });
});
