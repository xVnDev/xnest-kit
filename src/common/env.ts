import { z } from 'zod';

/**
 * Zod schema for a boolean-like environment variable.
 *
 * Accepts the string values `"true"`, `"1"`, `"false"`, and `"0"` and
 * transforms them to a `boolean`. Any other value fails validation.
 */
export const zodBooleanEnv = z
  .enum(['true', '1', 'false', '0'])
  .transform((value) => value === 'true' || value === '1');

/**
 * Zod schema for a non-negative integer environment variable.
 *
 * Accepts a decimal integer string (`/^\d+$/`) and transforms it to a `number`.
 * Negative values, decimals, and non-numeric strings fail validation.
 */
export const zodIntegerEnv = z.string().regex(/^\d+$/).transform(Number);

/**
 * Zod schema for a comma-separated environment variable.
 *
 * Splits the string on `,` and drops empty entries (no trimming is applied).
 */
export const zodCsvEnv = z
  .string()
  .transform((value) => value.split(',').filter((entry) => entry.length > 0));
