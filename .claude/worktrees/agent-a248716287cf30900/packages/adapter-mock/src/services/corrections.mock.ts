import type { CorrectionService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `corrections` in demo mode. Implemented in B19.
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createCorrectionService(_ctx: MockContext): CorrectionService {
  const todo = notImplemented('corrections');
  return {
    create: todo('create'),
    list: todo('list'),
    get: todo('get'),
    approve: todo('approve'),
    reject: todo('reject'),
    cancel: todo('cancel'),
  };
}
