import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('leaveTypes');

/** Query keys for `leaveTypes` (all prefixed with the mode). Extend here in B27. */
export const leaveTypeKeys = {
  ...base,
};
