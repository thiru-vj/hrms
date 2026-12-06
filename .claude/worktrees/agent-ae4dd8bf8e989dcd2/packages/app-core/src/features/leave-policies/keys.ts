import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('leavePolicies');

/** Query keys for `leavePolicies` (all prefixed with the mode). */
export const leavePolicyKeys = {
  ...base,
  /** Admin list, optionally filtered by leave type. */
  adminList: (mode: DataMode, filter: unknown) => base.list(mode, filter),
};
