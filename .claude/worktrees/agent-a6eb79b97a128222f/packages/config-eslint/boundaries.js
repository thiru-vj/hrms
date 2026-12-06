/**
 * Architectural boundary rules (docs/architecture/02-monorepo-structure.md §3).
 *
 * ESLint replaces (does not merge) a rule's options when two config objects set it,
 * so every preset builds ONE `no-restricted-imports` / `no-restricted-globals`
 * entry through `restrict()` from the groups below.
 */

/** @typedef {{ paths?: Array<{ name: string, message: string, importNames?: string[] }>, patterns?: Array<{ group: string[], message: string }> }} ImportGroup */
/** @typedef {Array<{ name: string, message: string }>} GlobalGroup */

const NEUTRAL_MSG =
  'Platform-neutral package: no DOM, Next.js or React Native imports. Inject a driver/adapter instead.';
const HTTP_MSG =
  'Direct HTTP is only allowed in @hrms/adapter-rest/src/http. Use a service from @hrms/app-core instead.';
const DATA_LAYER_MSG =
  'UI must not depend on data adapters, seed data or wire DTOs. Use @hrms/app-core hooks and @hrms/domain models. Only the composition root (src/lib/services.ts) may import adapters.';
const FEATURE_INTERNALS_MSG =
  "Import other features only through their public surface: '@/features/<name>'.";

/** @type {Record<string, ImportGroup>} */
export const importGroups = {
  /** react-dom, next/*, react-native: forbidden in packages shared by web + mobile. */
  platformSpecific: {
    paths: [{ name: 'react-dom', message: NEUTRAL_MSG }],
    patterns: [
      { group: ['react-dom/*', 'next', 'next/*'], message: NEUTRAL_MSG },
      { group: ['react-native', 'react-native/*', 'expo', 'expo-*'], message: NEUTRAL_MSG },
    ],
  },
  /** HTTP client libraries: only adapter-rest may use them. */
  httpLibraries: {
    patterns: [
      {
        group: ['axios', 'axios/*', 'ky', 'ky/*', 'got', 'superagent', 'node-fetch'],
        message: HTTP_MSG,
      },
    ],
  },
  /** Data-layer internals: forbidden in UI code. */
  dataLayer: {
    patterns: [
      {
        group: [
          '@hrms/adapter-*',
          '@hrms/mock-data',
          '@hrms/mock-data/*',
          '@hrms/api-contracts',
          '@hrms/api-contracts/*',
        ],
        message: DATA_LAYER_MSG,
      },
    ],
  },
  /** Deep imports into another feature's internals. */
  featureInternals: {
    patterns: [{ group: ['@/features/*/*'], message: FEATURE_INTERNALS_MSG }],
  },
};

/** @type {Record<string, GlobalGroup>} */
export const globalGroups = {
  browser: ['window', 'document', 'localStorage', 'sessionStorage', 'navigator', 'location'].map(
    (name) => ({ name, message: NEUTRAL_MSG }),
  ),
  fetch: [
    { name: 'fetch', message: HTTP_MSG },
    { name: 'XMLHttpRequest', message: HTTP_MSG },
  ],
};

/**
 * Build a single config object that sets both restriction rules.
 * @param {{ files?: string[], imports?: ImportGroup[], globals?: GlobalGroup[] }} options
 * @returns {import('eslint').Linter.Config}
 */
export function restrict({ files, imports = [], globals = [] }) {
  const paths = imports.flatMap((g) => g.paths ?? []);
  const patterns = imports.flatMap((g) => g.patterns ?? []);
  const restrictedGlobals = globals.flat();

  /** @type {import('eslint').Linter.RulesRecord} */
  const rules = {};
  if (paths.length > 0 || patterns.length > 0) {
    rules['no-restricted-imports'] = ['error', { paths, patterns }];
  }
  if (restrictedGlobals.length > 0) {
    rules['no-restricted-globals'] = ['error', ...restrictedGlobals];
  }
  return { name: 'hrms/boundaries', ...(files ? { files } : {}), rules };
}
