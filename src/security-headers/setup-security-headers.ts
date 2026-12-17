import type { INestApplication } from '@nestjs/common';
import helmet from 'helmet';

import type { XNestSecurityHeadersOptions } from './security-headers.options.js';
import { resolveSecurityHeadersOptions } from './security-headers.options.js';

/** Apply helmet's secure defaults, with an explicit opt-out. */
export function setupSecurityHeaders(
  app: INestApplication,
  options: XNestSecurityHeadersOptions = {},
): void {
  const resolved = resolveSecurityHeadersOptions(options);
  if (!resolved.enabled) {
    return;
  }

  app.use(helmet(resolved.helmet));
}
