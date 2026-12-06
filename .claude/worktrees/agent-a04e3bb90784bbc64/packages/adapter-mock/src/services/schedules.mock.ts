import type { ScheduleService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `schedules` in demo mode. Implemented in B17.
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createScheduleService(_ctx: MockContext): ScheduleService {
  const todo = notImplemented('schedules');
  return {
    list: todo('list'),
    get: todo('get'),
    create: todo('create'),
    update: todo('update'),
    assign: todo('assign'),
    assignments: todo('assignments'),
  };
}
