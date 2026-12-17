import type { XNestModuleOptions } from '../core/index.js';

export {
  DEFAULT_LOG_LEVEL,
  DEFAULT_REQUEST_ID_HEADER,
  resolveLoggerOptions,
} from './logger.options.js';
export type {
  ResolvedLoggerOptions,
  XNestLoggerOptions,
} from './logger.options.js';
export {
  createRequestContextMiddleware,
  createRequestId,
  getRequestId,
  REQUEST_ID_SYMBOL,
  resolveRequestId,
} from './request-context.js';
export {
  createRedactOptions,
  DEFAULT_REDACT_CENSOR,
  DEFAULT_REDACT_PATHS,
  mergeRedactPaths,
} from './redact.js';
export type { PinoRedactOptions } from './redact.js';

/** Placeholder module API, replaced by the pino adapter in P1-02b. */

export function forRoot(options: XNestModuleOptions): XNestModuleOptions {
  return options;
}

export function forRootAsync(options: XNestModuleOptions): XNestModuleOptions {
  return options;
}

export function register(options: XNestModuleOptions): XNestModuleOptions {
  return options;
}
