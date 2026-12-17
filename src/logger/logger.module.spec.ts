import { EventEmitter } from 'node:events';
import type { IncomingMessage, ServerResponse } from 'node:http';

import type {
  FactoryProvider,
  MiddlewareConsumer,
  Provider,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { DestinationStream } from 'pino';
import { describe, expect, it, vi } from 'vitest';

import {
  XNEST_LOGGER_OPTIONS,
  XNestLoggerMiddleware,
  XNestLoggerModule,
} from './logger.module.js';
import { resolveLoggerOptions } from './logger.options.js';
import {
  buildPinoOptions,
  createHttpLoggingMiddleware,
  createPinoLogger,
  XNEST_LOGGER,
  XNEST_LOGGER_RESOLVED_OPTIONS,
  XNestLoggerService,
} from './logger.service.js';
import { runWithRequestContext } from './request-context.js';

function findProvider(
  providers: readonly Provider[] | undefined,
  token: unknown,
): FactoryProvider | undefined {
  return providers?.find(
    (provider): provider is FactoryProvider =>
      typeof provider !== 'function' &&
      'provide' in provider &&
      provider.provide === token,
  );
}

function outputOf(write: ReturnType<typeof vi.fn>): string {
  return write.mock.calls.map(([chunk]) => String(chunk)).join('');
}

describe('XNestLoggerModule', () => {
  it('registers and exports pino providers', () => {
    const dynamicModule = XNestLoggerModule.forRoot({
      isGlobal: true,
      level: 'warn',
    });

    expect(dynamicModule.module).toBe(XNestLoggerModule);
    expect(dynamicModule.global).toBe(true);
    expect(dynamicModule.providers).toEqual(
      expect.arrayContaining([
        XNestLoggerMiddleware,
        XNestLoggerService,
        expect.objectContaining({ provide: XNEST_LOGGER_OPTIONS }),
        expect.objectContaining({ provide: XNEST_LOGGER_RESOLVED_OPTIONS }),
        expect.objectContaining({ provide: XNEST_LOGGER }),
      ]),
    );
    expect(dynamicModule.exports).toEqual(
      expect.arrayContaining([
        XNEST_LOGGER_OPTIONS,
        XNEST_LOGGER_RESOLVED_OPTIONS,
        XNEST_LOGGER,
        XNestLoggerService,
      ]),
    );
  });

  it('resolves async options through injected providers', async () => {
    const dynamicModule = XNestLoggerModule.forRootAsync({
      imports: [],
      inject: ['LOGGER_LEVEL'],
      useFactory: async (level: unknown) => ({ level: String(level) }),
    });
    const provider = findProvider(
      dynamicModule.providers,
      XNEST_LOGGER_OPTIONS,
    );

    expect(dynamicModule.imports).toEqual([]);
    expect(provider?.inject).toEqual(['LOGGER_LEVEL']);
    await expect(provider?.useFactory('debug')).resolves.toEqual({
      level: 'debug',
    });
  });

  it('compiles the module and exposes the adapter', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [XNestLoggerModule.forRoot({ level: 'debug' })],
    }).compile();

    expect(moduleRef.get(XNestLoggerService)).toBeInstanceOf(
      XNestLoggerService,
    );
    expect(moduleRef.get(XNEST_LOGGER_RESOLVED_OPTIONS)).toMatchObject({
      level: 'debug',
    });
    await moduleRef.close();
  });

  it('generates and propagates a request id when none is supplied', () => {
    const options = resolveLoggerOptions(
      { level: 'debug' },
      { NODE_ENV: 'test' },
    );
    const write = vi.fn();
    const destination = { write } as unknown as DestinationStream;
    const middleware = new XNestLoggerMiddleware(
      options,
      createPinoLogger(options, destination),
    );
    const request = {
      method: 'GET',
      url: '/health',
      headers: {},
    } as unknown as IncomingMessage;
    const setHeader = vi.fn();
    const response = Object.assign(new EventEmitter(), {
      statusCode: 200,
      setHeader,
    }) as unknown as ServerResponse;
    const next = vi.fn();

    middleware.use(request, response, next);
    const requestId = setHeader.mock.calls[0]?.[1];
    response.emit('finish');

    expect(requestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(next).toHaveBeenCalledOnce();
    expect(outputOf(write)).toContain(String(requestId));
  });

  it('applies the request middleware to every route', () => {
    const forRoutes = vi.fn();
    const apply = vi.fn(() => ({ forRoutes }));

    new XNestLoggerModule().configure({
      apply,
    } as unknown as MiddlewareConsumer);

    expect(apply).toHaveBeenCalledWith(XNestLoggerMiddleware);
    expect(forRoutes).toHaveBeenCalledWith('*');
  });

  it('propagates the request id through the module middleware', () => {
    const options = resolveLoggerOptions(
      { requestIdHeader: 'x-correlation-id', level: 'debug' },
      { NODE_ENV: 'test' },
    );
    const write = vi.fn();
    const destination = { write } as unknown as DestinationStream;
    const middleware = new XNestLoggerMiddleware(
      options,
      createPinoLogger(options, destination),
    );
    const request = {
      method: 'GET',
      url: '/health',
      headers: { 'x-correlation-id': 'corr-123' },
    } as unknown as IncomingMessage;
    const setHeader = vi.fn();
    const response = Object.assign(new EventEmitter(), {
      statusCode: 200,
      setHeader,
    }) as unknown as ServerResponse;
    const next = vi.fn();

    middleware.use(request, response, next);
    response.emit('finish');

    expect(setHeader).toHaveBeenCalledWith('x-correlation-id', 'corr-123');
    expect(next).toHaveBeenCalledOnce();
    expect(outputOf(write)).toContain('corr-123');
  });
});

describe('pino adapter', () => {
  it('uses an opt-in pretty transport and safe serializer options', () => {
    const plain = buildPinoOptions(
      resolveLoggerOptions({}, { NODE_ENV: 'test' }),
    );
    const pretty = buildPinoOptions(
      resolveLoggerOptions({ pretty: true }, { NODE_ENV: 'development' }),
    );

    expect(plain.transport).toBeUndefined();
    expect(pretty.transport).toMatchObject({
      target: 'pino-pretty',
      options: { colorize: false },
    });
  });

  it('writes all nest logger methods with redacted fields and request ids', () => {
    const options = resolveLoggerOptions(
      { level: 'trace' },
      { NODE_ENV: 'test' },
    );
    const write = vi.fn();
    const destination = { write } as unknown as DestinationStream;
    const logger = createPinoLogger(options, destination);
    const service = new XNestLoggerService(logger, options);

    expect(service.pino).toBe(logger);
    expect(service.resolvedOptions).toBe(options);

    runWithRequestContext('req-42', () => {
      service.log('hello', 'App', { password: 'hunter2' });
      service.error({ token: 'secret-token' }, 'bad', 'App');
      service.warn('warn-message');
      service.debug('debug-message');
      service.verbose('verbose-message');
      service.fatal({ event: 'fatal' });
      service.log('with-extra', 'App', 42);
    });

    const output = outputOf(write);
    for (const message of [
      'hello',
      'bad',
      'warn-message',
      'debug-message',
      'verbose-message',
      'fatal',
      'with-extra',
    ]) {
      expect(output).toContain(message);
    }
    expect(output).toContain('"requestId":"req-42"');
    expect(output).not.toContain('hunter2');
    expect(output).not.toContain('secret-token');
    expect(output).toContain('[Redacted]');
  });

  it('omits request headers from http logs', () => {
    const options = resolveLoggerOptions(
      { level: 'debug' },
      { NODE_ENV: 'test' },
    );
    const write = vi.fn();
    const destination = { write } as unknown as DestinationStream;
    const middleware = createHttpLoggingMiddleware(
      createPinoLogger(options, destination),
      options,
    );
    const request = {
      method: 'GET',
      url: '/health',
      headers: {
        cookie: 'session=do-not-log',
        authorization: 'Bearer do-not-log',
      },
    } as unknown as IncomingMessage;
    const response = Object.assign(new EventEmitter(), {
      statusCode: 200,
    }) as unknown as ServerResponse;
    const next = vi.fn();

    middleware(request, response, next);
    response.emit('finish');

    expect(next).toHaveBeenCalledOnce();
    expect(outputOf(write)).not.toContain('do-not-log');
    expect(outputOf(write)).toContain('"requestId"');
  });
});
