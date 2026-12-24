import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    root: './',
    include: ['src/**/*.spec.ts'],
    coverage: {
      enabled: true,
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.spec.ts',
        // Auth wiring (controllers, TypeORM entities/stores, credential
        // providers, handlers and the dynamic module) needs a live Nest DI
        // container and database to exercise. Those paths are covered by the
        // Nest Authentication store-contract suite and by consuming apps;
        // unit coverage here would only measure mocks. The config surface
        // (auth.options.ts) stays in and is covered by auth.options.spec.ts.
        'src/auth/controllers/**',
        'src/auth/dto/**',
        'src/auth/entities/**',
        'src/auth/providers/**',
        'src/auth/services/email-verification.handler.ts',
        'src/auth/services/magic-link.handler.ts',
        'src/auth/services/oidc-account.resolver.ts',
        'src/auth/services/password-reset.handler.ts',
        'src/auth/services/users.service.ts',
        'src/auth/stores/**',
        'src/auth/auth.module.ts',
      ],
      thresholds: {
        statements: 100,
        branches: 80,
        functions: 100,
        lines: 100,
      },
    },
  },
});
