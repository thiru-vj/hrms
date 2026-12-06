import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('dashboards');

/** Query keys for `dashboards` (all prefixed with the mode). Extend here in B23. */
export const dashboardKeys = {
  ...base,
  view: (mode: DataMode, kind: 'staff' | 'manager' | 'admin') => base.scoped(mode, kind),
};
