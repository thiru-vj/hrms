import type { DataMode } from '@hrms/domain';
import { createFeatureKeys } from '../../query/keys';

const base = createFeatureKeys('attendance');

/** Query keys for `attendance` (all prefixed with the mode). Extend here in B18/B19. */
export const attendanceKeys = {
  ...base,
  today: (mode: DataMode) => base.scoped(mode, 'today'),
  history: (mode: DataMode, employeeId: string, range: unknown) =>
    base.scoped(mode, 'history', employeeId, range),
  monthSummary: (mode: DataMode, employeeId: string, month: string) =>
    base.scoped(mode, 'month', employeeId, month),
  board: (mode: DataMode, scope: 'team' | 'org', params: unknown) =>
    base.scoped(mode, 'board', scope, params),
};
