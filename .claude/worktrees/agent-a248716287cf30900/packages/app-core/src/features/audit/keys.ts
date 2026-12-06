import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('audit');

/** Query keys for `audit` (all prefixed with the mode). Extend here in B26. */
export const auditKeys = {
  ...base,
};
