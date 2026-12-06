import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('reports');

/** Query keys for `reports` (all prefixed with the mode). */
export const reportKeys = {
  ...base,
  run: (mode: DataMode, type: string, filters: unknown, params?: unknown) =>
    base.scoped(mode, 'run', type, filters, params),
  summary: (mode: DataMode, type: string, filters: unknown) =>
    base.scoped(mode, 'summary', type, filters),
};
