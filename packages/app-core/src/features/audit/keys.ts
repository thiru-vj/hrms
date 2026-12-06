import type { AuditListQuery } from '@hrms/data-access';
import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('audit');

/** Query keys for `audit` (all prefixed with the mode). */
export const auditKeys = {
  ...base,
  /** Cursor-paged trail (infinite query); filters without `cursor`. */
  feed: (mode: DataMode, filters: Omit<AuditListQuery, 'cursor'>) =>
    base.scoped(mode, 'feed', filters),
  actors: (mode: DataMode) => base.scoped(mode, 'actors'),
};
