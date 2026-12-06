/**
 * Source of "now" for adapters. Domain rules never read the clock; adapters get one
 * injected so tests (and demo time travel) can pin it.
 */
export interface Clock {
  now(): Date;
}

/** The real clock. Only composition roots should use it. */
export const systemClock: Clock = { now: () => new Date() };

/** A clock frozen at `instant` that can be moved explicitly (tests). */
export interface FixedClock extends Clock {
  set(instant: string | Date): void;
  advance(ms: number): void;
}

export function createFixedClock(instant: string | Date): FixedClock {
  let current = new Date(instant).getTime();
  return {
    now: () => new Date(current),
    set: (next) => {
      current = new Date(next).getTime();
    },
    advance: (ms) => {
      current += ms;
    },
  };
}
