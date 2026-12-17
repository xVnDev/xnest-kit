import { XNestLoggerModule } from './logger.module.js';

export {
  XNEST_LOGGER_OPTIONS,
  XNestLoggerMiddleware,
  XNestLoggerModule,
} from './logger.module.js';
export type {
  XNestLoggerModuleAsyncOptions,
  XNestLoggerModuleOptions,
} from './logger.module.js';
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
  peekRequestId,
  REQUEST_ID_SYMBOL,
  resolveRequestId,
  runWithRequestContext,
} from './request-context.js';
export {
  createRedactOptions,
  DEFAULT_REDACT_CENSOR,
  DEFAULT_REDACT_PATHS,
  mergeRedactPaths,
} from './redact.js';
export type { PinoRedactOptions } from './redact.js';
export {
  buildPinoOptions,
  createHttpLoggingMiddleware,
  createPinoLogger,
  XNEST_LOGGER,
  XNEST_LOGGER_RESOLVED_OPTIONS,
  XNestLoggerService,
} from './logger.service.js';

export const forRoot = XNestLoggerModule.forRoot.bind(XNestLoggerModule);
export const forRootAsync =
  XNestLoggerModule.forRootAsync.bind(XNestLoggerModule);
export const register = forRoot;
