import type { ConsoleLoggerOptions } from '@nestjs/common';

/**
 * Process-environment shape used when resolving logger defaults.
 */
type Env = Readonly<Record<string, string | undefined>>;

/**
 * Secret-like property names masked by default before an entry is written.
 *
 * A bare name (`password`) matches that key at any depth; a dotted path
 * (`req.headers.authorization`) matches the trailing keys of a path, also at
 * any depth. Nest compares keys case-insensitively and skips array indices.
 * Callers extend this list via `loggerConfig({ redact: ... })`.
 *
 * @see https://docs.nestjs.com/application/logger.md#redacting-sensitive-values
 */
const DEFAULT_REDACT_PATHS: readonly string[] = Object.freeze([
  'password',
  'passwd',
  'pwd',
  'secret',
  'client_secret',
  'clientSecret',
  'token',
  'accessToken',
  'refreshToken',
  'apiKey',
  'api_key',
  'authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'x-auth-token',
  'privateKey',
  'private_key',
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["set-cookie"]',
  'req.headers["x-api-key"]',
  'req.headers["x-auth-token"]',
  'headers.authorization',
  'headers.cookie',
  'headers["set-cookie"]',
  'headers["x-api-key"]',
]);

/**
 * Replacement written in place of every redacted value.
 *
 * This is Nest's own default censor, making the resulting entries consistent
 * with logs produced by an unconfigured `ConsoleLogger`. Override it with
 * `loggerConfig({ redact: { paths: [...], censor: '***' } })`.
 *
 * @see https://docs.nestjs.com/application/logger.md#redacting-sensitive-values
 */
const DEFAULT_REDACT_CENSOR = '[REDACTED]';

/**
 * `ConsoleLoggerOptions` extended with a callable form that re-resolves the
 * defaults.
 *
 * The same value can be handed straight to `new ConsoleLogger(loggerConfig)`
 * (static form) or invoked as `loggerConfig(overrides)` to obtain a fresh
 * plain options object. The callable form is useful when options are built
 * after imports, or when a caller wants to override production defaults.
 * There is no bootstrap helper or logger module: pass the options to Nest's
 * `ConsoleLogger` or to the `logger` option of `NestFactory.create()`.
 *
 * @see https://docs.nestjs.com/application/logger.md#basic-customization
 */
export type LoggerConfig = ConsoleLoggerOptions &
  ((options?: ConsoleLoggerOptions, env?: Env) => ConsoleLoggerOptions);

/**
 * Normalize the caller's redaction setting together with the safe defaults.
 *
 * Both `ConsoleLogger` forms are accepted: a `string[]` of paths (which keeps
 * {@link DEFAULT_REDACT_CENSOR}) or `{ paths, censor }`. Blank paths are
 * discarded and duplicates removed so Nest's redactor sees each key once.
 * Redaction covers structured params and non-string messages in both text and
 * JSON mode; plain string messages, error messages and stack traces are left
 * untouched by Nest.
 *
 * @param override Redact option from `ConsoleLoggerOptions`, if any.
 * @returns A `{ paths, censor }` object ready for `ConsoleLoggerOptions.redact`.
 * @see https://docs.nestjs.com/application/logger.md#redacting-sensitive-values
 */
function resolveRedact(override: ConsoleLoggerOptions['redact']): {
  readonly paths: string[];
  readonly censor: string;
} {
  const paths = Array.isArray(override) ? override : (override?.paths ?? []);
  const censor = Array.isArray(override)
    ? DEFAULT_REDACT_CENSOR
    : (override?.censor ?? DEFAULT_REDACT_CENSOR);

  return {
    paths: [
      ...new Set(
        [...DEFAULT_REDACT_PATHS, ...paths].filter(
          (path) => path.trim().length > 0,
        ),
      ),
    ],
    censor,
  };
}

/**
 * Resolve one complete `ConsoleLoggerOptions` object from caller overrides.
 *
 * `json` is enabled only when `process.env.NODE_ENV` is `production`, which
 * gives one machine-readable record per line in container platforms; an
 * explicit `options.json` always wins. Every formatter option below has a
 * safe default and can likewise be overridden. `structuredParams` keeps plain
 * objects passed after a message as metadata on the same entry, and
 * `flattenParams` stays off so those fields remain nested under `params`.
 *
 * @param options Caller overrides; unspecified values use the defaults.
 * @param _env Kept in the public signature for future env injection. Currently
 *   unused: `process.env` is read directly so values loaded after import (for
 *   example from a `.env` file) are still observed.
 * @returns Resolved options accepted by `new ConsoleLogger(...)`.
 * @see https://docs.nestjs.com/application/logger.md#json-logging
 * @see https://docs.nestjs.com/application/logger.md#basic-customization
 * @see https://docs.nestjs.com/application/logger.md#structured-logging-params
 */
function resolveConfig(
  options: ConsoleLoggerOptions = {},
  _env: Env = process.env,
): ConsoleLoggerOptions {
  return {
    ...options,
    // Log format: JSON in production (ECS), colored text otherwise.
    json: options.json ?? process.env.NODE_ENV === 'production',
    // Explicitly enabled; pass false for plain text or strict JSON output.
    colors: options.colors ?? true,
    // Elapsed time since the previous line; Nest ignores it in JSON mode.
    timestamp: options.timestamp ?? true,
    // Force console.log/console.error instead of stdout/stderr writes.
    forceConsole: options.forceConsole ?? false,
    // Readable multi-line text by default; Nest would default to true under json.
    compact: options.compact ?? false,
    // Max array elements to include when formatting (null/Infinity shows all).
    maxArrayLength: options.maxArrayLength ?? 100,
    // Max characters to include when formatting (null/Infinity shows all).
    maxStringLength: options.maxStringLength ?? 10_000,
    // Sort object keys while formatting.
    sorted: options.sorted ?? false,
    // Object recursion depth when formatting (null/Infinity recurses fully).
    depth: options.depth ?? 5,
    // Include non-enumerable properties/symbols when formatting.
    showHidden: options.showHidden ?? false,
    // Line break length when formatting (Infinity prints a single line).
    breakLength: options.breakLength ?? Infinity,
    // Treat trailing plain objects as structured metadata.
    structuredParams: options.structuredParams ?? true,
    // Spread structured params into the root JSON object.
    flattenParams: options.flattenParams ?? false,
    // Mask sensitive properties at any depth (case-insensitive).
    redact: resolveRedact(options.redact),
  };
}

/**
 * Ready-to-use `ConsoleLogger` options, also callable as a resolver.
 *
 * Use the static form wherever `ConsoleLoggerOptions` is expected, or call it
 * to re-resolve with overrides. `json` defaults to `true` in production and
 * `false` elsewhere; common secret fields are redacted with `[REDACTED]`.
 * The callable form returns a plain object, never this function itself.
 *
 * @example
 * ```ts
 * import { ConsoleLogger } from '@nestjs/common';
 * import { NestFactory } from '@nestjs/core';
 * import { loggerConfig } from 'xnest-kit/logger';
 *
 * const app = await NestFactory.create(AppModule, {
 *   logger: new ConsoleLogger(loggerConfig),
 * });
 *
 * // Explicit overrides after configuration has loaded:
 * const debugLogger = new ConsoleLogger(loggerConfig({ json: false }));
 * ```
 *
 * @see https://docs.nestjs.com/application/logger.md#logging-in-production
 * @see https://docs.nestjs.com/application/logger.md#json-logging
 */
export const loggerConfig = Object.assign(
  resolveConfig,
  resolveConfig(),
) as LoggerConfig;
