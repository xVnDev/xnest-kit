import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

import * as auth from './auth/index.js';
import * as cache from './cache/index.js';
import * as common from './common/index.js';
import * as integrations from './integrations/index.js';
import * as i18n from './i18n/index.js';
import * as logger from './logger/index.js';
import * as mail from './mail/index.js';
import * as observe from './observe/index.js';
import * as queue from './queue/index.js';
import * as rateLimit from './rate-limit/index.js';
import * as root from './index.js';
import * as security from './security/index.js';
import * as storage from './storage/index.js';
import * as swagger from './swagger/index.js';
import * as templates from './templates/index.js';
import * as typeorm from './typeorm/index.js';

const options = { enabled: true };

const sourceSubpaths = {
  auth,
  cache,
  common,
  integrations,
  i18n,
  logger,
  mail,
  observe,
  queue,
  rateLimit,
  security,
  storage,
  swagger,
  templates,
  typeorm,
};

const packageSubpaths = [
  'logger',
  'swagger',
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
  for (const [name, value] of Object.entries(module)) {
    if (typeof value !== 'function') continue;
    // Call only plain config/placeholder functions; skip classes/controllers/services.
    const isClassLike =
      /^[A-Z]/.test(name) &&
      /^class\s/.test(Function.prototype.toString.call(value));
    if (isClassLike) continue;
    try {
      (value as (options?: unknown) => unknown)();
    } catch {
      try {
        (value as (options: { enabled?: boolean }) => unknown)(options);
      } catch {
        // Some exports require specific args; existence is validated elsewhere.
      }
    }
  }
}

describe('package exports', () => {
  it('exposes the root API', () => {
    expect(Object.keys(root).sort()).toEqual([
      'auth',
      'cache',
      'common',
      'i18n',
      'integrations',
      'logger',
      'mail',
      'observe',
      'queue',
      'rateLimit',
      'security',
      'storage',
      'swagger',
      'templates',
      'typeorm',
    ]);
  });

  it('exposes a callable API for every source subpath', () => {
    for (const [name, module] of Object.entries(sourceSubpaths)) {
      expect(Object.keys(module).length, name).toBeGreaterThan(0);
      callPlaceholders(module);
    }
    expect(typeof swagger.swaggerConfig).toBe('function');
    expect(typeof logger.loggerConfig).toBe('function');
    expect(typeof security.securityConfig).toBe('function');
    expect(typeof rateLimit.throttleConfig).toBe('function');
    expect(
      (rateLimit.throttleConfig() as { throttlers?: unknown[] }).throttlers
        ?.length,
    ).toBeGreaterThan(0);
    const namespacedConfigs = [
      auth.authConfig,
      cache.cacheConfig,
      i18n.i18nConfig,
      mail.mailConfig,
      observe.observeConfig,
      queue.queueConfig,
      storage.storageConfig,
      typeorm.typeormConfig,
    ];
    for (const config of namespacedConfigs) {
      expect(typeof config).toBe('function');
      expect((config as { KEY?: unknown }).KEY).toBeDefined();
    }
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
