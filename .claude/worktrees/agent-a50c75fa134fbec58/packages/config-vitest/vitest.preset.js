import { mergeConfig } from 'vitest/config';

/**
 * Shared Vitest defaults. Plain JS so every package's vitest.config.ts can import
 * it without a build step; public types live in vitest.preset.d.ts.
 *
 * @type {import('vitest/config').ViteUserConfig}
 */
export const basePreset = {
  test: {
    environment: 'node',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    passWithNoTests: true,
    clearMocks: true,
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.{test,spec}.{ts,tsx}',
        'src/**/__tests__/**',
        'src/generated/**',
        'src/**/index.ts',
      ],
    },
  },
};

/**
 * Package-level config = shared preset + overrides.
 * @example export default definePackageConfig({ test: { environment: 'jsdom' } });
 * @param {import('vitest/config').ViteUserConfig} [overrides]
 * @returns {import('vitest/config').ViteUserConfig}
 */
export function definePackageConfig(overrides = {}) {
  return mergeConfig(basePreset, overrides);
}
