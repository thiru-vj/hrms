import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('leave');

/** Query keys for `leave` (all prefixed with the mode). Extend here in B20/B21/B22. */
export const leaveKeys = {
  ...base,
  types: (mode: DataMode) => base.scoped(mode, 'types'),
  balances: (mode: DataMode, employeeId: string, year?: number) =>
    base.scoped(mode, 'balances', employeeId, year),
  ledger: (mode: DataMode, balanceId: string) => base.scoped(mode, 'ledger', balanceId),
  requests: (mode: DataMode, employeeId: string, params: unknown) =>
    base.scoped(mode, 'requests', employeeId, params),
  preview: (mode: DataMode, input: unknown) => base.scoped(mode, 'preview', input),
  calendar: (mode: DataMode, params: unknown) => base.scoped(mode, 'calendar', params),
};
