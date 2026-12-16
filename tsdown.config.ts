import { defineConfig } from 'tsdown';

/**
 * Build config for the package root and future subpath entries.
 * Add new public subpaths to the `entry` map in P0-03.
 */
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    config: 'src/config/index.ts',
    core: 'src/core/index.ts',
    logger: 'src/logger/index.ts',
    swagger: 'src/swagger/index.ts',
    csrf: 'src/csrf/index.ts',
    'security-headers': 'src/security-headers/index.ts',
    'rate-limit': 'src/rate-limit/index.ts',
    cache: 'src/cache/index.ts',
    typeorm: 'src/typeorm/index.ts',
    queue: 'src/queue/index.ts',
    i18n: 'src/i18n/index.ts',
    mail: 'src/mail/index.ts',
    storage: 'src/storage/index.ts',
    observe: 'src/observe/index.ts',
    common: 'src/common/index.ts',
    templates: 'src/templates/index.ts',
    security: 'src/security/index.ts',
    auth: 'src/auth/index.ts',
    integrations: 'src/integrations/index.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  sourcemap: true,
  target: 'es2023',
  treeshake: true,
  checks: {
    legacyCjs: false,
  },
  outDir: 'dist',
  outExtensions({ format }) {
    return { js: format === 'cjs' ? '.cjs' : '.js' };
  },
});
