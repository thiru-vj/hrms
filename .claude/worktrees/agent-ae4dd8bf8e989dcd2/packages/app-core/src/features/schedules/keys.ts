import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('schedules');

/** Query keys for `schedules` (all prefixed with the mode). Extend here in B17. */
export const scheduleKeys = {
  ...base,
  assignments: (mode: DataMode, employeeId: string) => base.scoped(mode, 'assignments', employeeId),
};
