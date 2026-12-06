import { globalGroups, importGroups, restrict } from '@hrms/eslint-config/boundaries';
import { next } from '@hrms/eslint-config/next';

/**
 * Component tests run the real app-core providers on the in-memory test adapter, so they
 * may import `@hrms/adapter-mock/testing` (and only that entry point). Everything else in
 * the data-layer rule still applies to them.
 */
const testDataLayer = {
  patterns: importGroups.dataLayer.patterns.flatMap(({ group, message }) => [
    {
      regex: '^@hrms/adapter-(?!mock/testing$)',
      message: `${message} Tests may import '@hrms/adapter-mock/testing' only.`,
    },
    { group: group.filter((g) => g !== '@hrms/adapter-*'), message },
  ]),
};

export default [
  ...next({ tsconfigRootDir: import.meta.dirname }),
  {
    ...restrict({
      files: ['**/*.test.tsx'],
      imports: [testDataLayer, importGroups.httpLibraries, importGroups.featureInternals],
      globals: [globalGroups.fetch],
    }),
    name: 'web/tests-may-use-the-test-adapter',
  },
  {
    name: 'web/ignores',
    ignores: ['playwright-report/**', 'test-results/**'],
  },
];
