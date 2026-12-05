import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('corrections');

/** Query keys for `corrections` (all prefixed with the mode). Extend here in B19. */
export const correctionKeys = {
  ...base,
};
