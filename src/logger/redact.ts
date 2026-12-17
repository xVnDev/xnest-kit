export const DEFAULT_REDACT_CENSOR = '[Redacted]';

export interface PinoRedactOptions {
  readonly paths: readonly string[];
  readonly censor: string;
}

/** Paths redacted by default to avoid logging credentials and session data. */
export const DEFAULT_REDACT_PATHS: readonly string[] = Object.freeze([
  'password',
  'passwd',
  'secret',
  'client_secret',
  'token',
  'accessToken',
  'refreshToken',
  'apiKey',
  'api_key',
  'authorization',
  'cookie',
  'set-cookie',
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["set-cookie"]',
  'req.headers["x-api-key"]',
  'req.headers["x-auth-token"]',
  'headers.authorization',
  'headers.cookie',
  'headers["set-cookie"]',
  'headers["x-api-key"]',
  '*.password',
  '*.token',
  '*.secret',
  '*.authorization',
  '*.cookie',
]);

export function mergeRedactPaths(
  paths: readonly string[] = [],
): readonly string[] {
  const extraPaths = Array.isArray(paths) ? paths : [];
  return [
    ...new Set(
      [...DEFAULT_REDACT_PATHS, ...extraPaths].filter(
        (path) => typeof path === 'string' && path.trim().length > 0,
      ),
    ),
  ];
}

export function createRedactOptions(
  paths: readonly string[] = [],
  censor: string = DEFAULT_REDACT_CENSOR,
): PinoRedactOptions {
  return { paths: [...mergeRedactPaths(paths)], censor };
}
