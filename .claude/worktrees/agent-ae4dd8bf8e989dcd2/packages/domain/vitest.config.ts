import { definePackageConfig } from '@hrms/vitest-config';

export default definePackageConfig({
  test: {
    coverage: {
      reporter: ['text-summary', 'lcov'],
      // B05 "done when": at least 95% coverage on the pure rules.
      thresholds: {
        'src/rules/**': { statements: 95, branches: 95, functions: 95, lines: 95 },
      },
    },
  },
});
