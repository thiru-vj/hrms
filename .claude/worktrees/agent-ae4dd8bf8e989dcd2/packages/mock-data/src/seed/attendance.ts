/**
 * Attendance for the last 90 calendar days up to and including yesterday, plus today's
 * early check-ins (Sam is in; Jordan is not, so the Staff persona can check in).
 *
 * Mix on working days: ~85% on time, ~8% late, ~3% early departure, ~2% missing check-out,
 * ~2% absent. Approved leave days are ON_LEAVE; weekends and holidays get no record.
 *
 * Every stored evaluation comes from the domain `evaluateDay`. Punch times are drawn from
 * small per-schedule pools of offsets (relative to the schedule start and end), so the
 * evaluation of one pool entry on a day with a uniform UTC offset is the same on every such
 * day. Those results are memoized, which keeps generation fast enough for the browser; the
 * invariant tests re-evaluate every record with `evaluateDay` and compare.
 */
import {
  AttendanceSource,
  AttendanceStatus,
  LeaveStatus,
  asAttendanceRecordId,
  countLeaveDays,
  evaluateDay,
  isWorkingDay,
} from '@hrms/domain';
import type {
  AttendanceEvaluation,
  AttendanceRecord,
  CompanySettings,
  Holiday,
  IsoDate,
  LeaveRequest,
  ScheduleSnapshot,
  WorkSchedule,
} from '@hrms/domain';
import { addDays, localTimeToMinutes } from '@hrms/shared-utils';
import type { EmployeeRow } from '../dataset';
import { STAFF_PERSONA, MANAGER_PERSONA } from '../personas';
import type { Rng } from '../random';
import type { SeedContext } from './context';
import { shortId } from './refs';
import { scheduleSnapshot } from './schedules';

export const ATTENDANCE_WINDOW_DAYS = 90;

type PunchKind = 'ontime' | 'late' | 'early' | 'missing';

interface Punch {
  kind: PunchKind;
  /** Seconds after the schedule start. */
  inSec: number;
  /** Seconds after the schedule end; `null` = no check-out. */
  outSec: number | null;
}

const POOL_SIZES: Readonly<Record<PunchKind, number>> = {
  ontime: 48,
  late: 16,
  early: 10,
  missing: 8,
};

function buildPool(rng: Rng, kind: PunchKind, graceMinutes: number): Punch[] {
  const out: Punch[] = [];
  for (let i = 0; i < POOL_SIZES[kind]; i += 1) {
    switch (kind) {
      case 'ontime':
        out.push({
          kind,
          inSec: rng.int(-28 * 60, graceMinutes * 60),
          outSec: rng.int(0, 80 * 60),
        });
        break;
      case 'late':
        out.push({
          kind,
          inSec: rng.int((graceMinutes + 1) * 60, 75 * 60),
          outSec: rng.int(0, 60 * 60),
        });
        break;
      case 'early':
        out.push({
          kind,
          inSec: rng.int(-20 * 60, (graceMinutes - 2) * 60),
          outSec: -rng.int(15 * 60, 110 * 60),
        });
        break;
      case 'missing':
        out.push({ kind, inSec: rng.int(-20 * 60, 25 * 60), outSec: null });
        break;
    }
  }
  return out;
}

export interface BuildAttendanceInput {
  employees: readonly EmployeeRow[];
  schedules: readonly WorkSchedule[];
  holidays: readonly Holiday[];
  leaveRequests: readonly LeaveRequest[];
  settings: CompanySettings;
}

/** Approved leave per `employeeId|date`: the portion of the day (0.5 or 1). */
export function approvedLeaveDays(
  leaveRequests: readonly LeaveRequest[],
  holidays: readonly Holiday[],
  settings: CompanySettings,
): Map<string, number> {
  const days = new Map<string, number>();
  for (const r of leaveRequests) {
    if (r.status !== LeaveStatus.APPROVED) continue;
    const { breakdown } = countLeaveDays({
      startDate: r.startDate,
      endDate: r.endDate,
      startSession: r.startSession,
      endSession: r.endSession,
      weekendDays: settings.weekendDays,
      holidays,
      countHolidaysAndWeekends: false,
    });
    for (const d of breakdown) {
      if (d.counted > 0) {
        const key = `${r.employee.id}|${d.date}`;
        days.set(key, (days.get(key) ?? 0) + d.counted);
      }
    }
  }
  return days;
}

/** Evaluate one record with the domain rule (no memoization). */
export function evaluateRecord(
  ctx: SeedContext,
  record: Pick<AttendanceRecord, 'workDate' | 'checkInAt' | 'checkOutAt' | 'schedule' | 'zoneId'>,
  settings: CompanySettings,
  holidayDates: ReadonlySet<IsoDate>,
  leavePortion = 0,
): AttendanceEvaluation {
  return evaluateDay(record, record.schedule, record.zoneId, {
    now: ctx.now,
    weekendDays: settings.weekendDays,
    isHoliday: holidayDates.has(record.workDate),
    leavePortion,
  });
}

export function buildAttendance(ctx: SeedContext, input: BuildAttendanceInput): AttendanceRecord[] {
  const { settings } = input;
  const zone = ctx.timeZone;
  const holidayDates = new Set(input.holidays.map((h) => h.date));
  const leaveDays = approvedLeaveDays(input.leaveRequests, input.holidays, settings);
  const scheduleById = new Map(input.schedules.map((s) => [s.id, s]));
  const snapshots = new Map<string, ScheduleSnapshot>(
    input.schedules.map((s) => [s.id, scheduleSnapshot(s)]),
  );

  const poolRng = ctx.rng('attendance:pools');
  const pools = new Map<string, Record<PunchKind, Punch[]>>();
  for (const s of input.schedules) {
    pools.set(s.id, {
      ontime: buildPool(poolRng, 'ontime', s.graceMinutes),
      late: buildPool(poolRng, 'late', s.graceMinutes),
      early: buildPool(poolRng, 'early', s.graceMinutes),
      missing: buildPool(poolRng, 'missing', s.graceMinutes),
    });
  }

  // Per (date, schedule): window instants, working flag and an offset signature.
  interface DayInfo {
    startMs: number;
    endMs: number;
    working: boolean;
    signature: string;
  }
  const dayInfo = new Map<string, DayInfo>();
  const infoFor = (date: IsoDate, schedule: WorkSchedule): DayInfo => {
    const key = `${date}|${schedule.id}`;
    const hit = dayInfo.get(key);
    if (hit) return hit;
    const start = localTimeToMinutes(schedule.startTime);
    let end = localTimeToMinutes(schedule.endTime);
    if (end <= start) end += 24 * 60;
    const midnight = ctx.clock.ms(date, 0);
    const nextMidnight = ctx.clock.ms(addDays(date, 1), 0);
    const uniform = ctx.clock.offsetMs(midnight) === ctx.clock.offsetMs(nextMidnight);
    const info: DayInfo = {
      startMs: ctx.clock.ms(date, start),
      endMs: ctx.clock.ms(date, end),
      working: isWorkingDay(date, schedule, settings.weekendDays) && !holidayDates.has(date),
      signature: uniform ? 'u' : date,
    };
    dayInfo.set(key, info);
    return info;
  };

  const memo = new Map<string, AttendanceEvaluation>();
  const evaluate = (memoKey: string, record: AttendanceRecord, portion: number) => {
    const hit = memo.get(memoKey);
    if (hit) return hit;
    const result = evaluateRecord(ctx, record, settings, holidayDates, portion);
    memo.set(memoKey, result);
    return result;
  };

  const from = ctx.day(-ATTENDANCE_WINDOW_DAYS);
  const records: AttendanceRecord[] = [];

  const makeRecord = (
    e: EmployeeRow,
    date: IsoDate,
    schedule: WorkSchedule,
    checkInMs: number | null,
    checkOutMs: number | null,
    source: AttendanceRecord['source'],
  ): AttendanceRecord => ({
    id: asAttendanceRecordId(`att-${shortId(e.id)}-${date}`),
    employeeId: e.id,
    workDate: date,
    checkInAt: checkInMs === null ? null : new Date(checkInMs).toISOString(),
    checkOutAt: checkOutMs === null ? null : new Date(checkOutMs).toISOString(),
    zoneId: zone,
    schedule: snapshots.get(schedule.id) ?? null,
    source,
    workedMinutes: 0,
    lateMinutes: 0,
    earlyDepartureMinutes: 0,
    missingCheckout: false,
    status: AttendanceStatus.ABSENT,
    version: 1,
  });

  for (const e of input.employees) {
    const schedule = e.workSchedule ? scheduleById.get(e.workSchedule.id) : undefined;
    if (!schedule) continue;
    const pool = pools.get(schedule.id);
    if (!pool) continue;
    const rng = ctx.rng(`attendance:${e.id}`);
    const lateBias = rng.float(0.5, 1.6);
    const mobileShare = rng.float(0.05, 0.45);
    const first = e.dateOfJoining > from ? e.dateOfJoining : from;
    const last = e.dateOfExit && e.dateOfExit < ctx.yesterday ? e.dateOfExit : ctx.yesterday;

    for (let date = first; date <= last; date = addDays(date, 1)) {
      const info = infoFor(date, schedule);
      if (!info.working) continue;
      const portion = leaveDays.get(`${e.id}|${date}`) ?? 0;
      if (portion >= 1) {
        const r = makeRecord(e, date, schedule, null, null, AttendanceSource.SYSTEM);
        records.push({ ...r, ...evaluate(`${schedule.id}|none|1`, r, 1) });
        continue;
      }
      const roll = rng.next();
      if (roll < 0.02 && portion === 0) {
        const r = makeRecord(e, date, schedule, null, null, AttendanceSource.SYSTEM);
        records.push({ ...r, ...evaluate(`${schedule.id}|none|0`, r, 0) });
        continue;
      }
      const lateCut = 0.07 + 0.08 * lateBias;
      const kind: PunchKind =
        roll < 0.04 ? 'missing' : roll < 0.07 ? 'early' : roll < lateCut ? 'late' : 'ontime';
      const list = pool[kind];
      const index = rng.int(0, list.length - 1);
      const punch = list[index];
      if (!punch) continue;
      const source = rng.chance(mobileShare) ? AttendanceSource.MOBILE : AttendanceSource.WEB;
      const r = makeRecord(
        e,
        date,
        schedule,
        info.startMs + punch.inSec * 1000,
        punch.outSec === null ? null : info.endMs + punch.outSec * 1000,
        source,
      );
      const memoKey = `${schedule.id}|${kind}|${index}|${portion}|${info.signature}`;
      records.push({ ...r, ...evaluate(memoKey, r, portion) });
    }
  }

  // Today: Sam is checked in; about half of the others too on a working day; Jordan is not.
  const todayRng = ctx.rng('attendance:today');
  for (const e of input.employees) {
    if (e.id === STAFF_PERSONA.employeeId) continue;
    if (e.dateOfJoining > ctx.today || (e.dateOfExit && e.dateOfExit < ctx.today)) continue;
    const schedule = e.workSchedule ? scheduleById.get(e.workSchedule.id) : undefined;
    if (!schedule) continue;
    const isSam = e.id === MANAGER_PERSONA.employeeId;
    const info = infoFor(ctx.today, schedule);
    const checkedIn = isSam || (info.working && todayRng.chance(0.55));
    if (!checkedIn || leaveDays.has(`${e.id}|${ctx.today}`)) continue;
    const inSec = isSam ? -9 * 60 - 12 : todayRng.int(-30 * 60, 8 * 60);
    const r = makeRecord(
      e,
      ctx.today,
      schedule,
      info.startMs + inSec * 1000,
      null,
      AttendanceSource.WEB,
    );
    records.push({ ...r, ...evaluateRecord(ctx, r, settings, holidayDates) });
  }

  return records.sort((a, b) =>
    a.workDate !== b.workDate
      ? a.workDate < b.workDate
        ? -1
        : 1
      : a.employeeId < b.employeeId
        ? -1
        : a.employeeId > b.employeeId
          ? 1
          : 0,
  );
}

/** Index records by `employeeId|workDate`. */
export function indexAttendance(
  records: readonly AttendanceRecord[],
): Map<string, AttendanceRecord> {
  return new Map(records.map((r) => [`${r.employeeId}|${r.workDate}`, r]));
}
