import { mergeRedactPaths } from './redact.js';

export const DEFAULT_LOG_LEVEL = 'info';
export const DEFAULT_REQUEST_ID_HEADER = 'x-request-id';

/** Options for the xnest-kit pino logger integration. */
export interface XNestLoggerOptions {
  /** Pino level; defaults to `info` or `XNEST_LOG_LEVEL`. */
  readonly level?: string;
  /** Pretty transport is opt-in and never enabled in production. */
  readonly pretty?: boolean;
  /** Extra pino redaction paths merged with the safe defaults. */
  readonly redact?: readonly string[];
  /** Header used to preserve or return the request/correlation id. */
  readonly requestIdHeader?: string;
  /** Optional pino logger name. */
  readonly name?: string;
}

export interface ResolvedLoggerOptions {
  readonly level: string;
  readonly pretty: boolean;
  readonly redact: readonly string[];
  readonly requestIdHeader: string;
  readonly name?: string;
}

export function resolveLoggerOptions(
  options: XNestLoggerOptions = {},
  env: Readonly<Record<string, string | undefined>> = process.env,
): ResolvedLoggerOptions {
  const requestIdHeader =
    options.requestIdHeader?.trim() || DEFAULT_REQUEST_ID_HEADER;
  const level = options.level || env.XNEST_LOG_LEVEL || DEFAULT_LOG_LEVEL;
  const pretty = options.pretty === true && env.NODE_ENV !== 'production';

  return {
    level,
    pretty,
    redact: mergeRedactPaths(options.redact),
    requestIdHeader: requestIdHeader.toLowerCase(),
    ...(options.name ? { name: options.name } : {}),
  };
}
