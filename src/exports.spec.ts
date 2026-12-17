import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

import type { XNestModuleOptions } from './core/index.js';

import * as auth from './auth/index.js';
import * as cache from './cache/index.js';
import * as common from './common/index.js';
import * as config from './config/index.js';
import * as core from './core/index.js';
import * as csrf from './csrf/index.js';
import * as integrations from './integrations/index.js';
import * as i18n from './i18n/index.js';
import * as logger from './logger/index.js';
import * as mail from './mail/index.js';
import * as observe from './observe/index.js';
import * as queue from './queue/index.js';
import * as rateLimit from './rate-limit/index.js';
import * as root from './index.js';
import * as security from './security/index.js';
import * as securityHeaders from './security-headers/index.js';
import * as storage from './storage/index.js';
import * as swagger from './swagger/index.js';
import * as templates from './templates/index.js';
import * as typeorm from './typeorm/index.js';

const options = { enabled: true };

const sourceSubpaths = {
  auth,
  cache,
  common,
  config,
  core,
  csrf,
  integrations,
  i18n,
  logger,
  mail,
  observe,
  queue,
  rateLimit,
  security,
  securityHeaders,
  storage,
  swagger,
  templates,
  typeorm,
};

const packageSubpaths = [
  'config',
  'core',
  'logger',
  'swagger',
  'csrf',
  'security-headers',
  'rate-limit',
  'cache',
  'typeorm',
  'queue',
  'i18n',
  'mail',
  'storage',
  'observe',
  'common',
  'templates',
  'security',
  'auth',
  'integrations',
];

function callPlaceholders(module: object): void {
  for (const value of Object.values(module)) {
    if (typeof value === 'function') {
      (value as (options: XNestModuleOptions) => unknown)(options);
    }
  }
}

describe('package exports', () => {
  it('exposes the root API and shared core helpers', () => {
    expect(Object.keys(root)).toEqual(
      expect.arrayContaining([
        'XNEST_MODULE_OPTIONS',
        'defineXNestAsyncModuleOptions',
        'defineXNestModuleOptions',
        'bootstrapXNestApp',
        'config',
        'core',
        'logger',
        'XNestLoggerModule',
        'XNestLoggerService',
      ]),
    );
    expect(typeof core.XNEST_MODULE_OPTIONS).toBe('symbol');
    expect(core.defineXNestModuleOptions(options)).toBe(options);
    expect(core.defineXNestAsyncModuleOptions(options)).toBe(options);
  });

  it('exposes a callable API for every source subpath', () => {
    for (const [name, module] of Object.entries(sourceSubpaths)) {
      expect(Object.keys(module).length, name).toBeGreaterThan(0);
      if (
        ![
          'config',
          'swagger',
          'logger',
          'securityHeaders',
          'core',
          'csrf',
          'rateLimit',
        ].includes(name)
      ) {
        callPlaceholders(module);
      }
    }
    expect(typeof config.XNestConfigModule.forRoot).toBe('function');
    expect(typeof config.XNestConfigModule.forRootAsync).toBe('function');
    expect(typeof config.XNestConfigService).toBe('function');
    expect(typeof swagger.setupOpenApi).toBe('function');
    expect(typeof swagger.resolveOpenApiOptions).toBe('function');
    expect(typeof logger.XNestLoggerModule.forRoot).toBe('function');
    expect(typeof logger.XNestLoggerModule.forRootAsync).toBe('function');
    expect(typeof logger.XNestLoggerService).toBe('function');
    expect(typeof logger.createHttpLoggingMiddleware).toBe('function');
    expect(typeof securityHeaders.setupSecurityHeaders).toBe('function');
    expect(typeof securityHeaders.resolveSecurityHeadersOptions).toBe(
      'function',
    );
    expect(typeof core.bootstrapXNestApp).toBe('function');
    expect(typeof core.resolveBootstrapOptions).toBe('function');
    expect(typeof core.orderBootstrapSteps).toBe('function');
    expect(typeof csrf.setupCsrf).toBe('function');
    expect(typeof csrf.resolveCsrfOptions).toBe('function');
    expect(typeof rateLimit.XNestRateLimitModule.forRoot).toBe('function');
    expect(typeof rateLimit.XNestRateLimitModule.forRootAsync).toBe('function');
    expect(typeof rateLimit.resolveRateLimitOptions).toBe('function');
  });

  it('resolves every built subpath through the export map', async () => {
    const require = createRequire(import.meta.url);

    for (const subpath of packageSubpaths) {
      const esm = await import(/* @vite-ignore */ `xnest-kit/${subpath}`);
      const cjs = require(`xnest-kit/${subpath}`);

      expect(Object.keys(esm).length, `${subpath} ESM`).toBeGreaterThan(0);
      expect(Object.keys(cjs).length, `${subpath} CJS`).toBeGreaterThan(0);
    }
  });
});
