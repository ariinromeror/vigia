import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/*'],
    coverage: {
      provider: 'v8',
      include: ['apps/*/src/**/*.ts', 'packages/*/src/**/*.ts'],
      exclude: ['**/*.test.ts'],
      reporter: ['text', 'html', 'json-summary'],
      reportsDirectory: 'coverage',
      thresholds: {
        'apps/gatekeeper/src/**': { lines: 80, functions: 80, branches: 80, statements: 80 },
        'apps/api/src/auth/**': { lines: 80, functions: 80, branches: 80, statements: 80 },
        'apps/api/src/security/**': { lines: 80, functions: 80, branches: 80, statements: 80 },
        'packages/shared/src/signing/**': {
          lines: 80,
          functions: 80,
          branches: 80,
          statements: 80,
        },
        'packages/shared/src/redact/**': { lines: 80, functions: 80, branches: 80, statements: 80 },
      },
    },
  },
});
