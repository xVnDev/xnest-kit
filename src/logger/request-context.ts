import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { DEFAULT_REQUEST_ID_HEADER } from './logger.options.js';

export const REQUEST_ID_SYMBOL = Symbol('XNEST_REQUEST_ID');

interface RequestContext {
  readonly requestId: string;
}

const requestContext = new AsyncLocalStorage<RequestContext>();

export function createRequestId(): string {
  return randomUUID();
}

export function getRequestId(): string | undefined {
  return requestContext.getStore()?.requestId;
}

export function runWithRequestContext<T>(
  requestId: string,
  callback: () => T,
): T {
  return requestContext.run({ requestId }, callback);
}

function readHeaderValue(request: IncomingMessage, header: string): string {
  const value = request.headers?.[header.toLowerCase()];
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === 'string' ? raw.trim().slice(0, 128) : '';
}

function cachedRequestId(request: IncomingMessage): string | undefined {
  const value = (request as IncomingMessage & Record<symbol, unknown>)[
    REQUEST_ID_SYMBOL
  ];
  return typeof value === 'string' ? value : undefined;
}

export function peekRequestId(
  request: IncomingMessage,
  header: string = DEFAULT_REQUEST_ID_HEADER,
): string | undefined {
  const existing = cachedRequestId(request);
  if (existing) {
    return existing;
  }

  const fromHeader = readHeaderValue(request, header);
  return fromHeader.length > 0 ? fromHeader : undefined;
}

export function resolveRequestId(
  request: IncomingMessage,
  header: string = DEFAULT_REQUEST_ID_HEADER,
): string {
  const requestId = peekRequestId(request, header) ?? createRequestId();

  Object.defineProperty(request, REQUEST_ID_SYMBOL, {
    value: requestId,
    configurable: true,
    enumerable: false,
  });

  return requestId;
}

export function createRequestContextMiddleware(
  options: { readonly requestIdHeader?: string } = {},
): (
  request: IncomingMessage,
  response: ServerResponse,
  next?: () => void,
) => void {
  const header = options.requestIdHeader?.trim() || DEFAULT_REQUEST_ID_HEADER;

  return (request, response, next) => {
    const requestId = resolveRequestId(request, header);

    runWithRequestContext(requestId, () => {
      if (typeof response.setHeader === 'function') {
        response.setHeader(header, requestId);
      }
      next?.();
    });
  };
}
