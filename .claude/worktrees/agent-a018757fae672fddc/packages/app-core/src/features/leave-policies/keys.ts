import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('leavePolicies');

/** Query keys for `leavePolicies` (all prefixed with the mode). Extend here in B27. */
export const leavePolicyKeys = {
  ...base,
};
