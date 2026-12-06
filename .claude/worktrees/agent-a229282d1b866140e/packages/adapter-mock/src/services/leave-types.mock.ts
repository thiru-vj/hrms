import type { LeaveTypeService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `leaveTypes` in demo mode. Implemented in B27.
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createLeaveTypeService(_ctx: MockContext): LeaveTypeService {
  const todo = notImplemented('leaveTypes');
  return {
    list: todo('list'),
    get: todo('get'),
    create: todo('create'),
    update: todo('update'),
    deactivate: todo('deactivate'),
    activate: todo('activate'),
  };
}
