import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('auth');

/** Query keys for `auth` (all prefixed with the mode). */
export const authKeys = {
  ...base,
  personas: (mode: DataMode) => base.scoped(mode, 'personas'),
};
