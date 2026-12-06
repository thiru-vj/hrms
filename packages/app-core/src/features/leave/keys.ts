import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('leave');

/** The `employeeId` slot used for the signed-in user's own balances and requests. */
export const LEAVE_SELF_KEY = 'me';

/** Query keys for `leave` (all prefixed with the mode). */
export const leaveKeys = {
  ...base,
  types: (mode: DataMode) => base.scoped(mode, 'types'),
  /** Every balance query (own and other employees'). */
  allBalances: (mode: DataMode) => base.scoped(mode, 'balances'),
  balances: (mode: DataMode, employeeId: string, year?: number) =>
    base.scoped(mode, 'balances', employeeId, year),
  ledger: (mode: DataMode, balanceId: string) => base.scoped(mode, 'ledger', balanceId),
  /** Every request list (own and other employees'). */
  allRequests: (mode: DataMode) => base.scoped(mode, 'requests'),
  requests: (mode: DataMode, employeeId: string, params: unknown) =>
    base.scoped(mode, 'requests', employeeId, params),
  preview: (mode: DataMode, input: unknown) => base.scoped(mode, 'preview', input),
  calendar: (mode: DataMode, params: unknown) => base.scoped(mode, 'calendar', params),
};
