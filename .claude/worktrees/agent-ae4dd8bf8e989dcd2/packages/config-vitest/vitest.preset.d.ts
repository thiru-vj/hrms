import type { ViteUserConfig } from 'vitest/config';

/** Shared Vitest defaults for every package. */
export declare const basePreset: ViteUserConfig;

/**
 * Package-level config = shared preset + overrides.
 * @example export default definePackageConfig({ test: { environment: 'jsdom' } });
 */
export declare function definePackageConfig(overrides?: ViteUserConfig): ViteUserConfig;
