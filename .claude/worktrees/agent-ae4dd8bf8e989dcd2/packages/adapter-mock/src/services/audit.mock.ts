import type { AuditService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `audit` in demo mode. Implemented in B26.
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createAuditService(_ctx: MockContext): AuditService {
  const todo = notImplemented('audit');
  return {
    list: todo('list'),
    get: todo('get'),
  };
}
