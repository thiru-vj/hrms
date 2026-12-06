import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('holidays');

/** Query keys for `holidays` (all prefixed with the mode). Extend here in B17. */
export const holidayKeys = {
  ...base,
  range: (mode: DataMode, from: string, to: string) => base.scoped(mode, 'range', from, to),
};
