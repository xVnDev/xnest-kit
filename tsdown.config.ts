import { defineConfig } from 'tsdown';

/**
 * Build config for the package root and future subpath entries.
 * Add new public subpaths to the `entry` map in P0-03.
 */
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    // P0-03b activates one entry per planned subpath: config, core, logger,
    // swagger, csrf, security-headers, rate-limit, cache, typeorm, queue,
    // i18n, mail, storage, observe, common, templates, security, auth,
    // integrations.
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
