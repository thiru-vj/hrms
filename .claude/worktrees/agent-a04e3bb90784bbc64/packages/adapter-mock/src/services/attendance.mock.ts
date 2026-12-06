import type { AttendanceService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `attendance` in demo mode. Implemented in B18 (self) and B19 (team / organization).
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createAttendanceService(_ctx: MockContext): AttendanceService {
  const todo = notImplemented('attendance');
  return {
    today: todo('today'),
    checkIn: todo('checkIn'),
    checkOut: todo('checkOut'),
    myHistory: todo('myHistory'),
    monthSummary: todo('monthSummary'),
    employeeHistory: todo('employeeHistory'),
    employeeMonthSummary: todo('employeeMonthSummary'),
    team: todo('team'),
    organization: todo('organization'),
  };
}
