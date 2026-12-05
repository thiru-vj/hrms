import type { DepartmentService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `departments` in demo mode. Implemented in B15.
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createDepartmentService(_ctx: MockContext): DepartmentService {
  const todo = notImplemented('departments');
  return {
    list: todo('list'),
    listAll: todo('listAll'),
    get: todo('get'),
    create: todo('create'),
    update: todo('update'),
    deactivate: todo('deactivate'),
    activate: todo('activate'),
    assignHead: todo('assignHead'),
    listMembers: todo('listMembers'),
  };
}
