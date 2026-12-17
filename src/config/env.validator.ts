import { z } from 'zod';
import type {
  EnvRecord,
  EnvSchema,
  EnvValidationErrorOptions,
  EnvValidationIssue,
  InferEnv,
  ValidateEnvOptions,
} from './config.types.js';

export class EnvValidationError extends Error {
  readonly issues: ReadonlyArray<EnvValidationIssue>;

  constructor(
    issues: ReadonlyArray<EnvValidationIssue>,
    label = 'environment',
  ) {
    const lines = issues.map((issue) => `- ${issue.path}: ${issue.message}`);
    super([`Invalid ${label} configuration:`, ...lines].join('\n'));
    this.name = 'EnvValidationError';
    this.issues = issues;
  }
}

const formatPath = (path: ReadonlyArray<PropertyKey>): string =>
  path.length === 0 ? '(root)' : path.map(String).join('.');

const SECRET_KEY_PATTERN =
  /(?:^|_)(?:secret|password|passwd|token|api[_-]?key|access[_-]?key|private[_-]?key|credential|auth|jwt)(?:$|_)/i;

const isSecretKey = (key: string): boolean => SECRET_KEY_PATTERN.test(key);

const redactSecrets = (
  message: string,
  source: EnvRecord,
  path: ReadonlyArray<PropertyKey>,
): string => {
  let redacted = message;
  for (const [key, value] of Object.entries(source)) {
    if (typeof value !== 'string' || value.length === 0) {
      continue;
    }
    if (!isSecretKey(key) && !path.some((part) => isSecretKey(String(part)))) {
      continue;
    }
    redacted = redacted.split(value).join('[redacted]');
  }
  return redacted;
};

const toIssues = (
  error: z.ZodError,
  options: EnvValidationErrorOptions = {},
): EnvValidationIssue[] => {
  const includeValues = options.includeValues === true;
  const source = options.source ?? {};
  return error.issues.map((issue) => {
    const path = formatPath(issue.path);
    if (!includeValues) {
      return {
        path,
        message: redactSecrets(issue.message, source, issue.path),
      };
    }
    const firstKey = issue.path.find((part) => typeof part === 'string');
    const value = typeof firstKey === 'string' ? source[firstKey] : undefined;
    const suffix =
      value === undefined ? '' : ` (received: ${JSON.stringify(value)})`;
    return { path, message: `${issue.message}${suffix}` };
  });
};

/** Create a Zod object schema from a raw shape of env keys. */
export function createEnvSchema<Shape extends z.ZodRawShape>(
  shape: Shape,
): z.ZodObject<Shape> {
  return z.object(shape);
}

/** Convert a Zod error into a readable, secret-safe error. */
export function formatEnvValidationError(
  error: z.ZodError,
  options: EnvValidationErrorOptions = {},
): EnvValidationError {
  return new EnvValidationError(toIssues(error, options), options.label);
}

/** Validate an env source with a schema, throwing a readable error on failure. */
export function validateEnv<T extends z.ZodType>(
  schema: EnvSchema<T>,
  source: EnvRecord = process.env,
  options: EnvValidationErrorOptions = {},
): InferEnv<T> {
  const result = schema.safeParse(source);
  if (!result.success) {
    throw formatEnvValidationError(result.error, {
      ...options,
      source,
    });
  }
  return result.data as InferEnv<T>;
}

/** Validate from a single options object. */
export function validateEnvOptions<T extends z.ZodType>(
  options: ValidateEnvOptions<T>,
): InferEnv<T> {
  return validateEnv(options.schema, options.source ?? process.env, {
    ...(options.includeValues === undefined
      ? {}
      : { includeValues: options.includeValues }),
    ...(options.label === undefined ? {} : { label: options.label }),
  });
}
