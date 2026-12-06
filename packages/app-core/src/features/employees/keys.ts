import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('employees');

/** Query keys for `employees` (all prefixed with the mode). */
export const employeeKeys = {
  ...base,
  team: (mode: DataMode, id: string, params?: unknown) => base.scoped(mode, 'team', id, params),
  lookups: (mode: DataMode) => base.scoped(mode, 'lookups'),
};
