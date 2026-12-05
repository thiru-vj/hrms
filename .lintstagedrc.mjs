/**
 * Runs on staged files at commit time. Kept fast on purpose:
 * full lint/typecheck/test run through Turborepo (`pnpm check`) and in CI.
 *
 * Prettier is invoked through `node` + its JS entry point: on Windows, lint-staged
 * cannot spawn the extension-less shell shim in node_modules/.bin (ENOENT).
 */
const prettier = 'node node_modules/prettier/bin/prettier.cjs --write --ignore-unknown';

export default {
  '*.{js,mjs,cjs,ts,tsx,json,jsonc,md,yml,yaml,css}': prettier,
};
