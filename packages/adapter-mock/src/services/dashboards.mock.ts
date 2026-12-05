import type { DashboardService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `dashboards` in demo mode. Implemented in B23.
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createDashboardService(_ctx: MockContext): DashboardService {
  const todo = notImplemented('dashboards');
  return {
    staff: todo('staff'),
    manager: todo('manager'),
    admin: todo('admin'),
  };
}
