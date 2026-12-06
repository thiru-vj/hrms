import { invariant } from './assert';

/** Deterministic pseudo-random generator. Never use `Math.random` in seeded code. */
export interface Rng {
  /** The seed this generator was created with. */
  readonly seed: number;
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [min, max], both inclusive. */
  int(min: number, max: number): number;
  /** Float in [min, max). */
  float(min: number, max: number): number;
  /** One element of a non-empty array. */
  pick<T>(items: readonly T[]): T;
  /** `true` with probability `p` (0..1). */
  chance(p: number): boolean;
  /** A shuffled copy (Fisher-Yates); the input is not mutated. */
  shuffle<T>(items: readonly T[]): T[];
  /** An independent generator derived from this one (stable for a given call order). */
  fork(): Rng;
}

/**
 * mulberry32: tiny, fast, good enough for seed data and tests.
 * The same seed always yields the same sequence on every platform.
 */
export function createRng(seed: number): Rng {
  invariant(Number.isFinite(seed), 'createRng: seed must be a finite number');
  let state = Math.trunc(seed) >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, max: number): number => {
    invariant(Number.isInteger(min) && Number.isInteger(max), 'int: bounds must be integers');
    invariant(min <= max, 'int: min must be <= max');
    return min + Math.floor(next() * (max - min + 1));
  };

  return {
    seed,
    next,
    int,
    float: (min, max) => min + next() * (max - min),
    pick: <T>(items: readonly T[]): T => {
      invariant(items.length > 0, 'pick: items must not be empty');
      return items[int(0, items.length - 1)] as T;
    },
    chance: (p) => next() < p,
    shuffle: <T>(items: readonly T[]): T[] => {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = int(0, i);
        [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
      }
      return copy;
    },
    fork: () => createRng(Math.floor(next() * 4294967296)),
  };
}
