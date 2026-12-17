import type { INestApplication } from '@nestjs/common';

import type { XNestCsrfOptions } from './csrf.options.js';
import { resolveCsrfOptions } from './csrf.options.js';

const supportedOptionKeys = new Set([
  'enabled',
  'disabled',
  'trustedOrigins',
  'exclude',
]);

function assertSupportedOptions(options: XNestCsrfOptions): void {
  const unsupported = Object.keys(options).filter(
    (key) => !supportedOptionKeys.has(key),
  );
  if (unsupported.length > 0) {
    throw new TypeError(`Unsupported CSRF options: ${unsupported.join(', ')}`);
  }
}

/** Apply Nest's built-in CSRF protection. */
export function setupCsrf(
  app: Pick<INestApplication, 'enableCsrfProtection'>,
  options: XNestCsrfOptions = {},
): void {
  assertSupportedOptions(options);
  const resolved = resolveCsrfOptions(options);
  if (!resolved.enabled) {
    return;
  }

  app.enableCsrfProtection(resolved.csrf);
}
