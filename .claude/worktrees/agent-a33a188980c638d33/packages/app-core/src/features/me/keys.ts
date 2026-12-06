import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('me');

/** Query keys for `me` (all prefixed with the mode). Profile / sessions keys land in B12. */
export const meKeys = {
  ...base,
  current: (mode: DataMode) => base.scoped(mode, 'current'),
  profile: (mode: DataMode) => base.scoped(mode, 'profile'),
  sessions: (mode: DataMode) => base.scoped(mode, 'sessions'),
};
