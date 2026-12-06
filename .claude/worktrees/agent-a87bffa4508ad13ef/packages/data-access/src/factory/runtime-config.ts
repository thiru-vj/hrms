import { DATA_MODES } from '@hrms/domain';
import type { DataMode } from '@hrms/domain';

export interface LatencyRange {
  min: number;
  max: number;
}

/**
 * Validated runtime configuration (doc 11 §7). Apps parse their env into this shape
 * (web: `apps/web/src/config/env.ts`; mobile: expo-constants).
 */
export interface RuntimeConfig {
  /** Modes offered on the login page (`NEXT_PUBLIC_DATA_MODES`). */
  dataModes: readonly DataMode[];
  /** Pre-selected mode (`NEXT_PUBLIC_DEFAULT_MODE`); must be in `dataModes`. */
  defaultMode: DataMode;
  /** Live backend URL (`NEXT_PUBLIC_API_BASE_URL`); `null` → live shows "not configured". */
  apiBaseUrl: string | null;
  /** adapter-rest backend profile (`NEXT_PUBLIC_API_PROFILE`), e.g. `standard`. */
  apiProfile: string;
  /** Mock latency (`NEXT_PUBLIC_DEMO_LATENCY_MS`, e.g. `150-500`). */
  demoLatencyMs: LatencyRange;
}

export const DEFAULT_RUNTIME_CONFIG: RuntimeConfig = {
  dataModes: ['demo'],
  defaultMode: 'demo',
  apiBaseUrl: null,
  apiProfile: 'standard',
  demoLatencyMs: { min: 150, max: 500 },
};

/** Parse `150-500` or `200` into a range; `null` for malformed input. */
export function parseLatencyRange(value: string): LatencyRange | null {
  const match = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(value);
  if (!match) return null;
  const min = Number(match[1]);
  const max = match[2] === undefined ? min : Number(match[2]);
  return max >= min ? { min, max } : null;
}

/** Parse `demo,live` into known, de-duplicated modes (unknown entries are dropped). */
export function parseDataModes(value: string): DataMode[] {
  const wanted = new Set(value.split(',').map((m) => m.trim().toLowerCase()));
  return DATA_MODES.filter((m) => wanted.has(m));
}
