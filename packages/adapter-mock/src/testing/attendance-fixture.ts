/**
 * Group C (attendance + corrections, B18/B19) test fixture, kept apart from `fixture.ts` so
 * parallel groups don't collide.
 *
 * `createAttendanceFixture()` = the base fixture plus a General schedule (09:30–18:30, grace
 * 10, Mon–Fri, the company default), one holiday and a week of attendance evaluated with the
 * domain `evaluateDay`. FIXTURE_TODAY (2026-12-07) is a Monday; "now" is 10:00 local.
 * - Sam is checked in today at 09:20; Taylor at 09:48 (late); Jordan has no record today.
 * - Jordan last week: Tue 12-01 absent (SYSTEM), Wed 12-02 missing check-out,
 *   Thu 12-03 late (09:52), Fri 12-04 on time. Mon 11-30 is a holiday.
 * - Pending corrections: Riley (12-02, missing check-out → Sam reviews) and Sam
 *   (12-03 late → an admin reviews).
 */
import {
  asAttendanceRecordId,
  asCorrectionRequestId,
  asEmployeeId,
  asHolidayId,
  asWorkScheduleId,
  evaluateDay,
} from '@hrms/domain';
import type {
  AttendanceRecord,
  CorrectionRequest,
  EmployeeRef,
  ScheduleSnapshot,
  WorkSchedule,
} from '@hrms/domain';
import type { DemoDataset } from '@hrms/mock-data';
import { zonedDateTimeToInstant } from '@hrms/shared-utils';
import { FIXTURE_NOW, FIXTURE_TIME_ZONE, createFixtureDataset } from './fixture';

export const FIXTURE_SCHEDULE_ID = asWorkScheduleId('sch-general');
export const FIXTURE_HOLIDAY_DATE = '2026-11-30';
const CREATED_AT = '2025-01-01T00:00:00.000Z';

function fixtureSchedule(): WorkSchedule {
  return {
    id: FIXTURE_SCHEDULE_ID,
    name: 'General',
    startTime: '09:30',
    endTime: '18:30',
    graceMinutes: 10,
    workingDays: [1, 2, 3, 4, 5],
    isDefault: true,
    assignedCount: 7,
    version: 1,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
  };
}

function snapshot(): ScheduleSnapshot {
  const s = fixtureSchedule();
  return {
    scheduleId: s.id,
    name: s.name,
    startTime: s.startTime,
    endTime: s.endTime,
    graceMinutes: s.graceMinutes,
    workingDays: [...s.workingDays],
  };
}

function fixtureRecord(
  employeeKey: string,
  workDate: string,
  checkIn: string | null,
  checkOut: string | null,
  source: AttendanceRecord['source'] = 'WEB',
): AttendanceRecord {
  const times = {
    workDate,
    checkInAt: checkIn ? zonedDateTimeToInstant(workDate, checkIn, FIXTURE_TIME_ZONE) : null,
    checkOutAt: checkOut ? zonedDateTimeToInstant(workDate, checkOut, FIXTURE_TIME_ZONE) : null,
  };
  return {
    id: asAttendanceRecordId(`att-${employeeKey}-${workDate}`),
    employeeId: asEmployeeId(`emp-${employeeKey}`),
    ...times,
    zoneId: FIXTURE_TIME_ZONE,
    schedule: snapshot(),
    source,
    ...evaluateDay(times, snapshot(), FIXTURE_TIME_ZONE, { now: FIXTURE_NOW, weekendDays: [6, 7] }),
    version: 1,
  };
}

/** The base fixture plus schedules, a holiday, attendance and corrections (group C). */
export function createAttendanceFixture(overrides: Partial<DemoDataset> = {}): DemoDataset {
  const base = createFixtureDataset();
  const ref = (key: string): EmployeeRef => {
    const e = base.employees.find((x) => x.id === `emp-${key}`);
    if (!e) throw new Error(`fixture: unknown employee ${key}`);
    return { id: e.id, employeeCode: e.employeeCode, fullName: e.fullName, avatarUrl: null };
  };
  const attendance: AttendanceRecord[] = [
    fixtureRecord('jordan-lee', '2026-12-01', null, null, 'SYSTEM'),
    fixtureRecord('jordan-lee', '2026-12-02', '09:28', null),
    fixtureRecord('jordan-lee', '2026-12-03', '09:52', '18:35'),
    fixtureRecord('jordan-lee', '2026-12-04', '09:25', '18:40'),
    fixtureRecord('riley-chen', '2026-12-02', '09:31', null),
    fixtureRecord('riley-chen', '2026-12-04', '09:20', '18:31'),
    fixtureRecord('sam-patel', '2026-12-03', '10:05', '18:45'),
    fixtureRecord('sam-patel', '2026-12-07', '09:20', null),
    fixtureRecord('taylor-brooks', '2026-12-07', '09:48', null),
  ];
  const record = (key: string, date: string): AttendanceRecord => {
    const r = attendance.find((a) => a.id === `att-${key}-${date}`);
    if (!r) throw new Error(`fixture: no record ${key} ${date}`);
    return r;
  };
  const riley = record('riley-chen', '2026-12-02');
  const sam = record('sam-patel', '2026-12-03');
  const pending = {
    status: 'PENDING',
    reviewer: null,
    reviewedAt: null,
    reviewComment: null,
    version: 1,
  } as const;
  const corrections: CorrectionRequest[] = [
    {
      id: asCorrectionRequestId('cr-001'),
      employee: ref('riley-chen'),
      attendanceRecordId: riley.id,
      workDate: riley.workDate,
      originalCheckIn: riley.checkInAt,
      originalCheckOut: null,
      requestedCheckIn: riley.checkInAt,
      requestedCheckOut: zonedDateTimeToInstant('2026-12-02', '18:40', FIXTURE_TIME_ZONE),
      reason: 'Forgot to check out.',
      createdAt: '2026-12-03T04:00:00.000Z',
      ...pending,
    },
    {
      id: asCorrectionRequestId('cr-002'),
      employee: ref('sam-patel'),
      attendanceRecordId: sam.id,
      workDate: sam.workDate,
      originalCheckIn: sam.checkInAt,
      originalCheckOut: sam.checkOutAt,
      requestedCheckIn: zonedDateTimeToInstant('2026-12-03', '09:30', FIXTURE_TIME_ZONE),
      requestedCheckOut: sam.checkOutAt,
      reason: 'Badge reader was down.',
      createdAt: '2026-12-04T04:00:00.000Z',
      ...pending,
    },
  ];
  return createFixtureDataset({
    schedules: [fixtureSchedule()],
    holidays: [
      {
        id: asHolidayId('hol-fixture'),
        date: FIXTURE_HOLIDAY_DATE,
        name: 'Fixture Day',
        type: 'PUBLIC',
        description: null,
        version: 1,
      },
    ],
    settings: { ...base.settings, defaultScheduleId: FIXTURE_SCHEDULE_ID },
    attendance,
    corrections,
    ...overrides,
  });
}
