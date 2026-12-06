/// <reference types="node" />
/**
 * Writes dist/tokens.css from the typed token source. Run with `pnpm generate`
 * (turbo `generate` task). The output is committed so consumers need no build step.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderTokensCss } from '../src/css';

const outFile = resolve(dirname(fileURLToPath(import.meta.url)), '../dist/tokens.css');

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, renderTokensCss(), 'utf8');
console.warn(`@hrms/ui-tokens: wrote ${outFile}`);
