import { defineConfig } from 'eslint/config';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import { base } from './base.js';
import { globalGroups, importGroups, restrict } from './boundaries.js';

/**
 * React rules shared by every React package.
 * @param {{ tsconfigRootDir: string }} options
 */
export function reactBase(options) {
  return defineConfig(
    base(options),
    {
      name: 'hrms/react',
      files: ['**/*.{jsx,tsx}'],
      extends: [react.configs.flat.recommended, react.configs.flat['jsx-runtime']],
      settings: { react: { version: 'detect' } },
      rules: {
        'react/prop-types': 'off',
        'react/self-closing-comp': 'error',
        'react/jsx-boolean-value': ['error', 'never'],
      },
    },
    {
      name: 'hrms/react-hooks',
      files: ['**/*.{ts,tsx}'],
      extends: [reactHooks.configs.flat.recommended],
    },
  );
}

/**
 * Platform-neutral React library (@hrms/app-core): React allowed, DOM / React Native / HTTP not.
 * @param {{ tsconfigRootDir: string }} options
 */
export function reactLibrary(options) {
  return defineConfig(
    reactBase(options),
    restrict({
      imports: [importGroups.platformSpecific, importGroups.httpLibraries],
      globals: [globalGroups.browser, globalGroups.fetch],
    }),
  );
}

/**
 * Web React library (@hrms/ui-web): DOM allowed; data layer and HTTP not.
 * @param {{ tsconfigRootDir: string }} options
 */
export function webLibrary(options) {
  return defineConfig(
    reactBase(options),
    restrict({
      imports: [importGroups.dataLayer, importGroups.httpLibraries],
      globals: [globalGroups.fetch],
    }),
  );
}
