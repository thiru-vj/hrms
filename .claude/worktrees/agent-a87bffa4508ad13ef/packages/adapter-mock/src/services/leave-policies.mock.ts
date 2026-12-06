import type { LeavePolicyService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `leavePolicies` in demo mode. Implemented in B27.
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createLeavePolicyService(_ctx: MockContext): LeavePolicyService {
  const todo = notImplemented('leavePolicies');
  return {
    list: todo('list'),
    get: todo('get'),
    create: todo('create'),
    update: todo('update'),
  };
}
