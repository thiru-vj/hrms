import type { LatencyRange } from '@hrms/data-access';
import { sleep } from '@hrms/shared-utils';

/** No artificial delay (tests). */
export const NO_LATENCY: LatencyRange = { min: 0, max: 0 };

export interface Latency {
  readonly range: LatencyRange;
  /** Wait a random time within the range (resolves on the next microtask for 0). */
  delay(): Promise<void>;
}

/**
 * Simulated network latency (doc 11 §5.2, default 150–500 ms; 0 in tests).
 * `random` is injectable for determinism; latency does not affect data, so it may use
 * `Math.random` by default.
 */
export function createLatency(
  range: LatencyRange = NO_LATENCY,
  random: () => number = Math.random,
): Latency {
  const min = Math.max(0, range.min);
  const max = Math.max(min, range.max);
  return {
    range: { min, max },
    delay: () => {
      if (max === 0) return Promise.resolve();
      return sleep(min + Math.round(random() * (max - min)));
    },
  };
}
