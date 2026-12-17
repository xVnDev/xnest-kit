import { Inject, Injectable } from '@nestjs/common';
import type { LoggerService } from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'node:http';

import pino from 'pino';
import type { DestinationStream, Logger, LoggerOptions } from 'pino';
import { pinoHttp } from 'pino-http';

import type { ResolvedLoggerOptions } from './logger.options.js';
import { getRequestId } from './request-context.js';
import { peekRequestId, resolveRequestId } from './request-context.js';
import { createRedactOptions } from './redact.js';

export const XNEST_LOGGER = Symbol('XNEST_LOGGER');
export const XNEST_LOGGER_RESOLVED_OPTIONS = Symbol(
  'XNEST_LOGGER_RESOLVED_OPTIONS',
);

type LogMethod = 'info' | 'error' | 'warn' | 'debug' | 'trace' | 'fatal';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeLogInput(
  message: unknown,
  optionalParams: readonly unknown[],
): { readonly fields: Record<string, unknown>; readonly text?: string } {
  const fields: Record<string, unknown> = {};
  let text: string | undefined;

  for (const value of [message, ...optionalParams]) {
    if (typeof value === 'string') {
      if (text === undefined) {
        text = value;
      } else {
        fields.context = value;
      }
    } else if (isRecord(value)) {
      Object.assign(fields, value);
    } else if (value !== undefined) {
      fields.extra = value;
    }
  }

  return text === undefined ? { fields } : { fields, text };
}

function serializeRequest(
  request: IncomingMessage,
  header: string,
): Record<string, unknown> {
  return {
    method: request.method,
    url: request.url,
    requestId: peekRequestId(request, header),
  };
}

function serializeResponse(response: ServerResponse): Record<string, unknown> {
  return { statusCode: response.statusCode };
}

export function buildPinoOptions(
  options: ResolvedLoggerOptions,
): LoggerOptions {
  return {
    level: options.level,
    redact: createRedactOptions(options.redact),
    mixin: () => {
      const requestId = getRequestId();
      return requestId ? { requestId } : {};
    },
    ...(options.name ? { name: options.name } : {}),
    ...(options.pretty
      ? {
          transport: {
            target: 'pino-pretty',
            options: { colorize: false, translateTime: 'SYS:standard' },
          },
        }
      : {}),
  };
}

export function createPinoLogger(
  options: ResolvedLoggerOptions,
  destination?: DestinationStream,
): Logger {
  return pino(buildPinoOptions(options), destination);
}

export function createHttpLoggingMiddleware(
  logger: Logger,
  options: ResolvedLoggerOptions,
): (
  request: IncomingMessage,
  response: ServerResponse,
  next?: () => void,
) => void {
  return pinoHttp({
    logger,
    genReqId: (request) => resolveRequestId(request, options.requestIdHeader),
    customAttributeKeys: { reqId: 'requestId' },
    serializers: {
      req: (request: IncomingMessage) =>
        serializeRequest(request, options.requestIdHeader),
      res: serializeResponse,
    },
    redact: createRedactOptions(options.redact),
    wrapSerializers: false,
  });
}

/** Nest-compatible pino adapter. All writes go through pino redaction. */
@Injectable()
export class XNestLoggerService implements LoggerService {
  constructor(
    @Inject(XNEST_LOGGER) private readonly logger: Logger,
    @Inject(XNEST_LOGGER_RESOLVED_OPTIONS)
    private readonly options: ResolvedLoggerOptions,
  ) {}

  get pino(): Logger {
    return this.logger;
  }

  get resolvedOptions(): Readonly<ResolvedLoggerOptions> {
    return this.options;
  }

  log(message: unknown, ...optionalParams: unknown[]): void {
    this.#write('info', message, optionalParams);
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    this.#write('error', message, optionalParams);
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    this.#write('warn', message, optionalParams);
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    this.#write('debug', message, optionalParams);
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    this.#write('trace', message, optionalParams);
  }

  fatal(message: unknown, ...optionalParams: unknown[]): void {
    this.#write('fatal', message, optionalParams);
  }

  #write(
    level: LogMethod,
    message: unknown,
    optionalParams: readonly unknown[],
  ): void {
    const { fields, text } = normalizeLogInput(message, optionalParams);
    const requestId = getRequestId();
    const payload = {
      ...fields,
      ...(requestId ? { requestId } : {}),
    };
    const write = this.logger[level] as (fields: object, text?: string) => void;

    if (text === undefined) {
      write.call(this.logger, payload);
    } else {
      write.call(this.logger, payload, text);
    }
  }
}
