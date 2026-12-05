import type { HolidayService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `holidays` in demo mode. Implemented in B17.
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createHolidayService(_ctx: MockContext): HolidayService {
  const todo = notImplemented('holidays');
  return {
    list: todo('list'),
    range: todo('range'),
    get: todo('get'),
    create: todo('create'),
    update: todo('update'),
    delete: todo('delete'),
  };
}
