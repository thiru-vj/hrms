import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('designations');

/** Query keys for `designations` (all prefixed with the mode). Extend here in B16. */
export const designationKeys = {
  ...base,
  options: (mode: DataMode, filter?: unknown) => base.scoped(mode, 'options', filter),
};
