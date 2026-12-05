import { next } from '@hrms/eslint-config/next';

export default [
  ...next({ tsconfigRootDir: import.meta.dirname }),
  {
    name: 'web/ignores',
    ignores: ['playwright-report/**', 'test-results/**'],
  },
];
