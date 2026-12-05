import { defineConfig } from 'eslint/config';
import { base } from './base.js';
import { globalGroups, importGroups, restrict } from './boundaries.js';

/**
 * Platform-neutral library (shared by web, mobile and the future MCP server):
 * no DOM / Next.js / React Native, no browser globals, no direct HTTP.
 *
 * @hrms/adapter-rest overrides the HTTP restriction for its src/http folder only.
 * @param {{ tsconfigRootDir: string }} options
 */
export function library(options) {
  return defineConfig(
    base(options),
    restrict({
      imports: [importGroups.platformSpecific, importGroups.httpLibraries],
      globals: [globalGroups.browser, globalGroups.fetch],
    }),
  );
}
