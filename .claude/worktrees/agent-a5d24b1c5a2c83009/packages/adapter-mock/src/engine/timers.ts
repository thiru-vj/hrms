/**
 * Timers are not in the ES2023 lib (neutral packages have no DOM or Node types), so they
 * are read from `globalThis` through a narrow interface (same approach as shared-utils).
 */
interface TimerHost {
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

const host = globalThis as unknown as TimerHost;

export const timers = {
  set: (callback: () => void, ms: number): unknown => host.setTimeout(callback, ms),
  clear: (handle: unknown): void => {
    host.clearTimeout(handle);
  },
};
