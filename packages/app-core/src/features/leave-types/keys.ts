import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('leaveTypes');

/** Query keys for `leaveTypes` (all prefixed with the mode). */
export const leaveTypeKeys = {
  ...base,
  /** Admin list, optionally filtered by status. */
  adminList: (mode: DataMode, filter: unknown) => base.list(mode, filter),
};
