/**
 * ~10 attendance correction requests. Pending ones sit with Sam (his team) and Omar; the
 * decided ones show every outcome. An approved correction rewrites its record (source
 * CORRECTION, re-evaluated with the domain `evaluateDay`).
 */
import {
  AttendanceSource,
  AttendanceStatus,
  CorrectionStatus,
  asCorrectionRequestId,
} from '@hrms/domain';
import type {
  AttendanceRecord,
  CompanySettings,
  CorrectionRequest,
  CorrectionRequestId,
  EmployeeId,
  Holiday,
  IsoInstant,
  User,
  UserId,
} from '@hrms/domain';
import { addDays, addMinutes, diffDays, localTimeToMinutes } from '@hrms/shared-utils';
import type { EmployeeRow } from '../dataset';
import type { SeedContext } from './context';
import { evaluateRecord } from './attendance';
import { employeeIdFor } from './employees';
import { actorRef, employeeRef, seq } from './refs';

export type CorrectionEventKind = 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface CorrectionEvent {
  kind: CorrectionEventKind;
  correctionId: CorrectionRequestId;
  at: IsoInstant;
  actorUserId: UserId;
  employeeId: EmployeeId;
  /** The manager who reviews (or reviewed) the request. */
  reviewerUserId: UserId | null;
}

interface CorrectionPlan {
  who: string;
  status: CorrectionStatus;
  /** Work date between `[min, max]` days ago. */
  daysAgo: readonly [number, number];
  /** Prefer a missing check-out (else a late check-in). */
  preferMissing: boolean;
  reason: string;
  reviewComment?: string;
}

const PLANS: readonly CorrectionPlan[] = [
  {
    who: 'jordan-lee',
    status: CorrectionStatus.PENDING,
    daysAgo: [1, 14],
    preferMissing: true,
    reason: 'Forgot to check out after the release call ran late.',
  },
  {
    who: 'mei-tanaka',
    status: CorrectionStatus.PENDING,
    daysAgo: [1, 20],
    preferMissing: false,
    reason: 'Was at a client site in the morning; checked in on arrival.',
  },
  {
    who: 'lucas-ferreira',
    status: CorrectionStatus.PENDING,
    daysAgo: [1, 20],
    preferMissing: true,
    reason: 'Laptop died before I could check out.',
  },
  {
    who: 'grace-liu',
    status: CorrectionStatus.PENDING,
    daysAgo: [1, 20],
    preferMissing: true,
    reason: 'Checked out from my phone but it did not sync.',
  },
  {
    who: 'jordan-lee',
    status: CorrectionStatus.APPROVED,
    daysAgo: [20, 70],
    preferMissing: false,
    reason: 'Badge reader was down; I was in from 09:25.',
    reviewComment: 'Confirmed with facilities.',
  },
  {
    who: 'diego-alvarez',
    status: CorrectionStatus.APPROVED,
    daysAgo: [20, 70],
    preferMissing: true,
    reason: 'Forgot to check out.',
    reviewComment: 'OK.',
  },
  {
    who: 'noah-fischer',
    status: CorrectionStatus.APPROVED,
    daysAgo: [10, 70],
    preferMissing: false,
    reason: 'Started with an early customer call from home.',
    reviewComment: 'Approved.',
  },
  {
    who: 'ana-costa',
    status: CorrectionStatus.APPROVED,
    daysAgo: [10, 70],
    preferMissing: true,
    reason: 'Network outage at the office in the evening.',
    reviewComment: 'Approved.',
  },
  {
    who: 'amara-nwosu',
    status: CorrectionStatus.REJECTED,
    daysAgo: [10, 70],
    preferMissing: false,
    reason: 'Traffic was terrible; please waive the late mark.',
    reviewComment: 'Corrections are for wrong punches, not for late arrivals.',
  },
  {
    who: 'mateo-gomez',
    status: CorrectionStatus.CANCELLED,
    daysAgo: [10, 70],
    preferMissing: true,
    reason: 'Forgot to check out.',
  },
];

export interface BuildCorrectionsInput {
  employees: readonly EmployeeRow[];
  users: readonly User[];
  attendance: AttendanceRecord[];
  holidays: readonly Holiday[];
  settings: CompanySettings;
}

export interface BuiltCorrections {
  corrections: CorrectionRequest[];
  attendance: AttendanceRecord[];
  events: CorrectionEvent[];
}

export function buildCorrections(ctx: SeedContext, input: BuildCorrectionsInput): BuiltCorrections {
  const rng = ctx.rng('corrections');
  const holidayDates = new Set(input.holidays.map((h) => h.date));
  const employeesById = new Map(input.employees.map((e) => [e.id, e]));
  const usersById = new Map(input.users.map((u) => [u.id, u]));
  const attendance = [...input.attendance];
  const used = new Set<number>();

  const inWindow = (r: AttendanceRecord, [min, max]: readonly [number, number]) => {
    const ago = diffDays(ctx.today, r.workDate);
    return ago >= min && ago <= max;
  };

  const drafts: { plan: CorrectionPlan; index: number; original: AttendanceRecord }[] = [];
  for (const plan of PLANS) {
    const employeeId = employeeIdFor(plan.who);
    const mine = attendance
      .map((r, index) => ({ r, index }))
      .filter(
        ({ r, index }) =>
          r.employeeId === employeeId &&
          !used.has(index) &&
          r.checkInAt !== null &&
          r.status !== AttendanceStatus.ON_LEAVE &&
          inWindow(r, plan.daysAgo),
      );
    const fits = (r: AttendanceRecord) =>
      plan.preferMissing ? r.missingCheckout : r.lateMinutes > 0;
    let pick = [...mine].reverse().find(({ r }) => fits(r));
    if (!pick) {
      // Turn a normal day into the kind of mistake the plan needs.
      const base = [...mine]
        .reverse()
        .find(({ r }) => r.checkOutAt !== null && r.lateMinutes === 0);
      if (!base) continue;
      const r = base.r;
      const schedule = r.schedule;
      let changed: AttendanceRecord;
      if (plan.preferMissing || !schedule) {
        changed = { ...r, checkOutAt: null };
      } else {
        const lateIn = ctx.clock.at(
          r.workDate,
          localTimeToMinutes(schedule.startTime) + schedule.graceMinutes + rng.int(8, 40),
        );
        changed = { ...r, checkInAt: lateIn };
      }
      changed = { ...changed, ...evaluateRecord(ctx, changed, input.settings, holidayDates) };
      attendance[base.index] = changed;
      pick = { r: changed, index: base.index };
    }
    used.add(pick.index);
    drafts.push({ plan, index: pick.index, original: pick.r });
  }

  // Ids follow creation order.
  const timed = drafts
    .map((d) => {
      const nextDay = addDays(d.original.workDate, 1);
      const createdAt =
        nextDay < ctx.today
          ? ctx.clock.at(nextDay, 10 * 60 + rng.int(0, 90))
          : ctx.clock.at(d.original.workDate, 21 * 60 + rng.int(0, 30));
      return { ...d, createdAt };
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));

  const corrections: CorrectionRequest[] = [];
  const events: CorrectionEvent[] = [];
  timed.forEach(({ plan, index, original, createdAt }, i) => {
    const id = asCorrectionRequestId(seq('cr', i + 1, 3));
    const employee = employeesById.get(original.employeeId);
    if (!employee) return;
    const schedule = original.schedule;
    const missing = original.checkOutAt === null;
    const requestedCheckIn =
      !missing && schedule
        ? ctx.clock.at(original.workDate, localTimeToMinutes(schedule.startTime) - rng.int(0, 10))
        : original.checkInAt;
    const requestedCheckOut =
      missing && schedule
        ? ctx.clock.at(original.workDate, localTimeToMinutes(schedule.endTime) + rng.int(0, 40))
        : original.checkOutAt;

    const manager = employee.manager ? employeesById.get(employee.manager.id) : undefined;
    const reviewerUser = manager?.userId ? usersById.get(manager.userId) : undefined;
    const applicantUserId = employee.userId;
    if (!applicantUserId) return;
    const decided =
      plan.status === CorrectionStatus.APPROVED || plan.status === CorrectionStatus.REJECTED;
    let reviewedAt: IsoInstant | null = null;
    if (decided || plan.status === CorrectionStatus.CANCELLED) {
      const day = addDays(createdAt.slice(0, 10), 1);
      reviewedAt =
        day < ctx.today ? ctx.clock.at(day, 15 * 60 + rng.int(0, 120)) : addMinutes(createdAt, 90);
    }

    corrections.push({
      id,
      employee: employeeRef(employee),
      attendanceRecordId: original.id,
      workDate: original.workDate,
      originalCheckIn: original.checkInAt,
      originalCheckOut: original.checkOutAt,
      requestedCheckIn,
      requestedCheckOut,
      reason: plan.reason,
      status: plan.status,
      reviewer: decided && reviewerUser ? actorRef(reviewerUser) : null,
      reviewedAt: decided ? reviewedAt : null,
      reviewComment: decided ? (plan.reviewComment ?? null) : null,
      version: plan.status === CorrectionStatus.PENDING ? 1 : 2,
      createdAt,
    });
    events.push({
      kind: 'SUBMITTED',
      correctionId: id,
      at: createdAt,
      actorUserId: applicantUserId,
      employeeId: employee.id,
      reviewerUserId: reviewerUser?.id ?? null,
    });
    if (plan.status !== CorrectionStatus.PENDING && reviewedAt) {
      events.push({
        kind: plan.status,
        correctionId: id,
        at: reviewedAt,
        actorUserId:
          plan.status === CorrectionStatus.CANCELLED
            ? applicantUserId
            : (reviewerUser?.id ?? applicantUserId),
        employeeId: employee.id,
        reviewerUserId: reviewerUser?.id ?? null,
      });
    }

    if (plan.status === CorrectionStatus.APPROVED) {
      const updated: AttendanceRecord = {
        ...original,
        checkInAt: requestedCheckIn,
        checkOutAt: requestedCheckOut,
        source: AttendanceSource.CORRECTION,
        version: original.version + 1,
      };
      attendance[index] = {
        ...updated,
        ...evaluateRecord(ctx, updated, input.settings, holidayDates),
      };
    }
  });

  events.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  return { corrections, attendance, events };
}
