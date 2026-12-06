import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('settings');

/** Query keys for `settings` (all prefixed with the mode). Extend here in B27. */
export const settingsKeys = {
  ...base,
  company: (mode: DataMode) => base.scoped(mode, 'company'),
  approvalPolicy: (mode: DataMode) => base.scoped(mode, 'approval-policy'),
};
