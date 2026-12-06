import type { ApprovalService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `approvals` in demo mode. Implemented in B21.
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createApprovalService(_ctx: MockContext): ApprovalService {
  const todo = notImplemented('approvals');
  return {
    pending: todo('pending'),
    pendingCount: todo('pendingCount'),
    history: todo('history'),
    context: todo('context'),
  };
}
