import type { IncomingMessage, ServerResponse } from 'node:http';

import { describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_LOG_LEVEL,
  DEFAULT_REQUEST_ID_HEADER,
  resolveLoggerOptions,
} from './logger.options.js';
import {
  createRequestContextMiddleware,
  createRequestId,
  getRequestId,
  REQUEST_ID_SYMBOL,
  resolveRequestId,
  runWithRequestContext,
} from './request-context.js';
import {
  createRedactOptions,
  DEFAULT_REDACT_CENSOR,
  DEFAULT_REDACT_PATHS,
  mergeRedactPaths,
} from './redact.js';

function requestWithHeaders(
  headers: Record<string, string | string[] | undefined>,
): IncomingMessage {
  return { headers } as IncomingMessage;
}

describe('logger options', () => {
  it('uses safe defaults', () => {
    expect(resolveLoggerOptions({}, { NODE_ENV: 'production' })).toMatchObject({
      level: DEFAULT_LOG_LEVEL,
      pretty: false,
      requestIdHeader: DEFAULT_REQUEST_ID_HEADER,
    });
  });

  it('reads the level from the environment and keeps pretty opt-in', () => {
    expect(
      resolveLoggerOptions(
        {},
        { NODE_ENV: 'production', XNEST_LOG_LEVEL: 'debug' },
      ),
    ).toMatchObject({ level: 'debug', pretty: false });

    expect(
      resolveLoggerOptions(
        { pretty: true, level: 'trace', name: 'api' },
        { NODE_ENV: 'development' },
      ),
    ).toMatchObject({ level: 'trace', pretty: true, name: 'api' });
  });

  it('normalizes custom request-id headers and merges redact paths', () => {
    const options = resolveLoggerOptions(
      {
        requestIdHeader: ' X-Correlation-Id ',
        redact: ['custom', 'password', '  '],
      },
      { NODE_ENV: 'test' },
    );

    expect(options.requestIdHeader).toBe('x-correlation-id');
    expect(options.redact).toContain('custom');
    expect(options.redact).toContain('password');
    expect(options.redact.filter((path) => path === 'password')).toHaveLength(
      1,
    );
  });

  it('redacts common secret fields by default', () => {
    for (const path of [
      'password',
      'token',
      'authorization',
      'cookie',
      'req.headers.authorization',
    ]) {
      expect(DEFAULT_REDACT_PATHS).toContain(path);
      expect(mergeRedactPaths()).toContain(path);
    }

    expect(createRedactOptions()).toEqual({
      paths: [...DEFAULT_REDACT_PATHS],
      censor: DEFAULT_REDACT_CENSOR,
    });
    expect(createRedactOptions(['custom'], '***').censor).toBe('***');
  });
});

describe('request context helpers', () => {
  it('generates an id and exposes it inside the async context', () => {
    expect(createRequestId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(runWithRequestContext('abc', () => getRequestId())).toBe('abc');
    expect(getRequestId()).toBeUndefined();
  });

  it('preserves an incoming header value and caches it on the request', () => {
    const request = requestWithHeaders({ 'x-request-id': '  incoming-id  ' });

    expect(resolveRequestId(request)).toBe('incoming-id');
    expect(resolveRequestId(request)).toBe('incoming-id');
    expect(
      (request as unknown as Record<symbol, unknown>)[REQUEST_ID_SYMBOL],
    ).toBe('incoming-id');
  });

  it('accepts array header values and custom header names', () => {
    const request = requestWithHeaders({ 'x-correlation-id': ['abc', 'def'] });

    expect(resolveRequestId(request, 'X-Correlation-Id')).toBe('abc');
  });

  it('writes the request id to the response header inside the context', () => {
    const request = requestWithHeaders({ 'x-request-id': 'from-header' });
    const setHeader = vi.fn();
    const next = vi.fn();
    const response = { setHeader } as unknown as ServerResponse;

    createRequestContextMiddleware()(request, response, () => {
      expect(getRequestId()).toBe('from-header');
      next();
    });

    expect(setHeader).toHaveBeenCalledWith('x-request-id', 'from-header');
    expect(next).toHaveBeenCalledOnce();
  });

  it('works without a next callback or a response header writer', () => {
    const request = requestWithHeaders({});
    const response = {} as ServerResponse;

    expect(() =>
      createRequestContextMiddleware({ requestIdHeader: 'x-correlation-id' })(
        request,
        response,
      ),
    ).not.toThrow();
    expect(resolveRequestId(request, 'x-correlation-id')).toMatch(
      /^[0-9a-f-]+$/,
    );
  });
});
