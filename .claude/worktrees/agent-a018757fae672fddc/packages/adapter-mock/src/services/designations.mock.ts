import type { DesignationService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `designations` in demo mode. Implemented in B16.
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createDesignationService(_ctx: MockContext): DesignationService {
  const todo = notImplemented('designations');
  return {
    list: todo('list'),
    listAll: todo('listAll'),
    get: todo('get'),
    create: todo('create'),
    update: todo('update'),
    deactivate: todo('deactivate'),
    activate: todo('activate'),
  };
}
