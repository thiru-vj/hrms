/**
 * Seeded randomness for the demo dataset. Never use `Math.random` here.
 *
 * Each concern draws from its own named stream (`streamFor(seed, 'attendance:emp-x')`), so
 * changing how one module consumes numbers does not reshuffle every other module.
 */
import { createRng } from '@hrms/shared-utils';
import type { Rng } from '@hrms/shared-utils';

export type { Rng } from '@hrms/shared-utils';

/** FNV-1a 32-bit hash of a string. */
export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** An independent generator for `label`, derived from `seed`. */
export function streamFor(seed: number, label: string): Rng {
  return createRng((hashString(label) ^ Math.imul(Math.trunc(seed) >>> 0, 0x9e3779b1)) >>> 0);
}

/** Pick by weight: `weighted(rng, [['A', 3], ['B', 1]])` returns `A` three times as often. */
export function weighted<T>(rng: Rng, options: readonly (readonly [T, number])[]): T {
  const total = options.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng.next() * total;
  for (const [value, w] of options) {
    roll -= w;
    if (roll < 0) return value;
  }
  const last = options[options.length - 1];
  if (!last) throw new Error('weighted: options must not be empty');
  return last[0];
}

/** A lowercase hex string of `length` characters. */
export function hex(rng: Rng, length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) out += rng.int(0, 15).toString(16);
  return out;
}
