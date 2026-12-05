import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('departments');

/** Query keys for `departments` (all prefixed with the mode). Extend here in B15. */
export const departmentKeys = {
  ...base,
  options: (mode: DataMode, filter?: unknown) => base.scoped(mode, 'options', filter),
  members: (mode: DataMode, id: string, params?: unknown) =>
    base.scoped(mode, 'members', id, params),
};
