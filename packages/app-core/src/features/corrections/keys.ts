import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('corrections');

/**
 * Query keys for `corrections` (all prefixed with the mode). Lists use the standard
 * `list(mode, query)`, where `query.scope` is `mine` or `review`.
 */
export const correctionKeys = {
  ...base,
};
