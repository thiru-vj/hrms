import type { EmployeeService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `employees` in demo mode. Implemented in B13 (list) and B14 (create / edit / lifecycle).
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createEmployeeService(_ctx: MockContext): EmployeeService {
  const todo = notImplemented('employees');
  return {
    list: todo('list'),
    get: todo('get'),
    create: todo('create'),
    update: todo('update'),
    activate: todo('activate'),
    deactivate: todo('deactivate'),
    assignManager: todo('assignManager'),
    assignRoles: todo('assignRoles'),
    team: todo('team'),
  };
}
