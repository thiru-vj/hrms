import type { LeaveService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `leave` in demo mode. Implemented in B20 (balances, apply, my requests), B21 (approve / reject) and B22 (calendar).
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createLeaveService(_ctx: MockContext): LeaveService {
  const todo = notImplemented('leave');
  return {
    types: todo('types'),
    myBalances: todo('myBalances'),
    employeeBalances: todo('employeeBalances'),
    balanceLedger: todo('balanceLedger'),
    adjustBalance: todo('adjustBalance'),
    preview: todo('preview'),
    apply: todo('apply'),
    cancel: todo('cancel'),
    myRequests: todo('myRequests'),
    employeeRequests: todo('employeeRequests'),
    get: todo('get'),
    calendar: todo('calendar'),
    approve: todo('approve'),
    reject: todo('reject'),
  };
}
