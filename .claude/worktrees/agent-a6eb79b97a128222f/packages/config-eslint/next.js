import nextPlugin from '@next/eslint-plugin-next';
import { defineConfig } from 'eslint/config';
import { globalGroups, importGroups, restrict } from './boundaries.js';
import { reactBase } from './react.js';

/** The only file in a web app allowed to import data adapters (doc 11 §2). */
export const COMPOSITION_ROOT = 'src/lib/services.ts';

/**
 * Next.js app preset (apps/web).
 * - UI code: no adapters / mock data / DTOs, no fetch/axios, no deep feature imports.
 * - Composition root: may import adapters (still no direct HTTP).
 * @param {{ tsconfigRootDir: string }} options
 */
export function next(options) {
  return defineConfig(
    reactBase(options),
    {
      name: 'hrms/next',
      plugins: { '@next/next': nextPlugin },
      rules: {
        ...nextPlugin.configs.recommended.rules,
        ...nextPlugin.configs['core-web-vitals'].rules,
        // Pages Router only; this project uses the App Router exclusively.
        '@next/next/no-html-link-for-pages': 'off',
      },
    },
    restrict({
      imports: [importGroups.dataLayer, importGroups.httpLibraries, importGroups.featureInternals],
      globals: [globalGroups.fetch],
    }),
    restrict({
      files: [COMPOSITION_ROOT],
      imports: [importGroups.httpLibraries],
      globals: [globalGroups.fetch],
    }),
  );
}
