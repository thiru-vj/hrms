import type { DataMode } from '@hrms/domain';

/** Every query key starts with the data mode, so demo and live data never mix (doc 11 §5.4). */
export type ModeKey<Rest extends readonly unknown[] = readonly unknown[]> = readonly [
  DataMode,
  ...Rest,
];

/** Standard keys for one feature: `[mode, feature, …]`. */
export interface FeatureKeys<F extends string> {
  /** Everything of the feature: invalidate this after most mutations. */
  all: (mode: DataMode) => readonly [DataMode, F];
  lists: (mode: DataMode) => readonly [DataMode, F, 'list'];
  list: <P>(mode: DataMode, params: P) => readonly [DataMode, F, 'list', P];
  details: (mode: DataMode) => readonly [DataMode, F, 'detail'];
  detail: (mode: DataMode, id: string) => readonly [DataMode, F, 'detail', string];
  /** Any other key under the feature: `scoped(mode, 'balances', year)`. */
  scoped: <R extends readonly unknown[]>(
    mode: DataMode,
    ...rest: R
  ) => readonly [DataMode, F, ...R];
}

/** Build the standard key factory for a feature (`feature` = the `HrmsServices` key). */
export function createFeatureKeys<F extends string>(feature: F): FeatureKeys<F> {
  return {
    all: (mode) => [mode, feature] as const,
    lists: (mode) => [mode, feature, 'list'] as const,
    list: (mode, params) => [mode, feature, 'list', params] as const,
    details: (mode) => [mode, feature, 'detail'] as const,
    detail: (mode, id) => [mode, feature, 'detail', id] as const,
    scoped: (mode, ...rest) => [mode, feature, ...rest] as const,
  };
}

/** Root keys. Feature keys live in `features/<name>/keys.ts`. */
export const queryKeys = {
  /** Everything cached for a mode (e.g. invalidate after "Reset demo data"). */
  root: (mode: DataMode) => [mode] as const,
  feature: createFeatureKeys,
};
