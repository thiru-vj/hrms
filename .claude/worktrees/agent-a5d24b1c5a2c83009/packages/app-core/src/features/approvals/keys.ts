import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('approvals');

/** Query keys for `approvals` (all prefixed with the mode). Extend here in B21. */
export const approvalKeys = {
  ...base,
  pending: (mode: DataMode, params: unknown) => base.scoped(mode, 'pending', params),
  pendingCount: (mode: DataMode) => base.scoped(mode, 'pending-count'),
  history: (mode: DataMode, params: unknown) => base.scoped(mode, 'history', params),
  context: (mode: DataMode, requestId: string) => base.scoped(mode, 'context', requestId),
};
