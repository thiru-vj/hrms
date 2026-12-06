import {
  ApproverType,
  AttendanceStatus,
  EmploymentStatus,
  LeaveStatus,
  LeaveTransactionType,
  Role,
  UserStatus,
  available,
  countLeaveDays,
  evaluateDay,
  findOverlappingLeave,
  isActiveLeaveStatus,
  replayLedger,
  wouldCreateManagerCycle,
  workDateFor,
} from '@hrms/domain';
import type { EmployeeId } from '@hrms/domain';
import {
  addDays,
  diffDays,
  isWeekendDay,
  startOfZonedDay,
  zonedDateTimeToInstant,
} from '@hrms/shared-utils';
import { describe, expect, it } from 'vitest';
import {
  ADMIN_PERSONA,
  DEMO_PERSONAS,
  MANAGER_PERSONA,
  STAFF_PERSONA,
  generateDemoDataset,
} from '../index';
import type { DemoDataset } from '../index';
import { createZoneClock } from './context';

const CASES = [
  { timeZone: 'Asia/Kolkata', today: '2026-12-05' },
  { timeZone: 'America/New_York', today: '2026-12-05' },
  // A Monday in early January: leave and attendance cross the leave-year boundary.
  { timeZone: 'America/New_York', today: '2027-01-04' },
  // Mid-year, across the US DST change in March.
  { timeZone: 'America/New_York', today: '2026-04-15' },
] as const;

describe.each(CASES)('invariants ($timeZone, $today)', ({ timeZone, today }) => {
  const ds: DemoDataset = generateDemoDataset({ seed: 42, today, timeZone });
  const yesterday = addDays(today, -1);
  const holidayDates = new Set(ds.holidays.map((h) => h.date));
  const employeesById = new Map(ds.employees.map((e) => [e.id, e]));
  const usersById = new Map(ds.users.map((u) => [u.id, u]));
  const isCurrent = (status: string) =>
    status === EmploymentStatus.ACTIVE || status === EmploymentStatus.ON_NOTICE;

  it('has the expected volumes', () => {
    expect(ds.organization.name).toBe('Lumen Works — Demo');
    expect(ds.organization.timeZone).toBe(timeZone);
    expect(ds.departments).toHaveLength(8);
    expect(ds.designations).toHaveLength(15);
    expect(new Set(ds.designations.map((d) => d.level))).toEqual(new Set([1, 2, 3, 4]));
    expect(ds.employees.length).toBeGreaterThanOrEqual(45);
    expect(ds.employees.length).toBeLessThanOrEqual(50);
    expect(ds.schedules.map((s) => [s.name, s.startTime, s.endTime])).toEqual([
      ['General', '09:30', '18:30'],
      ['Early', '07:00', '16:00'],
    ]);
    expect(ds.holidays.length).toBeGreaterThanOrEqual(11);
    expect(ds.holidays.length).toBeLessThanOrEqual(14);
    expect(ds.leaveTypes.map((t) => t.code)).toEqual(['CASUAL', 'SICK', 'EARNED', 'UNPAID']);
    expect(ds.leaveTypes.find((t) => t.code === 'UNPAID')?.requiresBalance).toBe(false);
    expect(ds.leavePolicies).toHaveLength(4);
    expect(ds.leaveRequests.length).toBeGreaterThanOrEqual(50);
    expect(ds.leaveRequests.length).toBeLessThanOrEqual(70);
    expect(new Set(ds.leaveRequests.map((r) => r.status))).toEqual(
      new Set(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']),
    );
    expect(ds.corrections.length).toBeGreaterThanOrEqual(8);
    expect(ds.corrections.length).toBeLessThanOrEqual(12);
    expect(ds.auditLogs.length).toBeGreaterThanOrEqual(180);
    expect(ds.auditLogs.length).toBeLessThanOrEqual(300);
    expect(ds.settings.approvalPolicy.steps).toEqual(['REPORTING_MANAGER', 'ORG_ADMIN']);
    expect(ds.settings.weekendDays).toEqual([6, 7]);
    expect(ds.settings.leaveYearStartMonth).toBe(1);
  });

  it('has unique ids, emails and sequential employee codes', () => {
    for (const key of [
      'users',
      'employees',
      'attendance',
      'leaveRequests',
      'leaveBalances',
      'leaveLedger',
      'notifications',
      'auditLogs',
      'corrections',
      'holidays',
    ] as const) {
      const ids = ds[key].map((x) => x.id);
      expect(new Set(ids).size, key).toBe(ids.length);
    }
    const emails = ds.employees.map((e) => e.workEmail);
    expect(new Set(emails).size).toBe(emails.length);
    for (const e of emails) expect(e).toMatch(/^[a-z]+\.[a-z]+@lumenworks\.demo$/);
    const codes = ds.employees.map((e) => e.employeeCode).sort();
    expect(codes[0]).toBe('EMP-00001');
    expect(codes.at(-1)).toBe(`EMP-${String(ds.employees.length).padStart(5, '0')}`);
    expect(ds.sequences.employeeCode).toBe(ds.employees.length + 1);
    const days = ds.attendance.map((r) => `${r.employeeId}|${r.workDate}`);
    expect(new Set(days).size).toBe(days.length);
  });

  it('includes the personas with their fixed ids', () => {
    for (const p of DEMO_PERSONAS) {
      const e = employeesById.get(p.employeeId);
      const u = usersById.get(p.userId);
      expect(e?.fullName).toBe(p.displayName);
      expect(e?.userId).toBe(p.userId);
      expect(e?.workEmail).toBe(p.email);
      expect(e?.designation?.title).toBe(p.jobTitle);
      expect(e?.department?.name).toBe(p.departmentName);
      expect(u?.roles).toEqual(p.roles);
      expect(u?.status).toBe(UserStatus.ACTIVE);
    }
    expect(employeesById.get(STAFF_PERSONA.employeeId)?.manager?.id).toBe(
      MANAGER_PERSONA.employeeId,
    );
    expect(ds.departments.find((d) => d.code === 'HR')?.head?.id).toBe(ADMIN_PERSONA.employeeId);
  });

  it('has a valid manager tree without cycles', () => {
    const managerOf = new Map<EmployeeId, EmployeeId | null>(
      ds.employees.map((e) => [e.id, e.manager?.id ?? null]),
    );
    expect(ds.employees.filter((e) => e.manager === null)).toHaveLength(1);
    for (const e of ds.employees) {
      expect(wouldCreateManagerCycle(e.id, e.manager?.id ?? null, managerOf)).toBe(false);
      if (e.manager) expect(employeesById.has(e.manager.id)).toBe(true);
    }
  });

  it('gives Sam exactly 6 active direct reports including Jordan', () => {
    const reports = ds.employees.filter(
      (e) =>
        e.manager?.id === MANAGER_PERSONA.employeeId &&
        e.employmentStatus === EmploymentStatus.ACTIVE,
    );
    expect(reports).toHaveLength(6);
    expect(reports.map((e) => e.id)).toContain(STAFF_PERSONA.employeeId);
  });

  it('has statuses, roles and at least two admins', () => {
    const byStatus = (s: string) => ds.employees.filter((e) => e.employmentStatus === s);
    expect(byStatus('ON_NOTICE').length).toBeGreaterThanOrEqual(1);
    expect(byStatus('INACTIVE').length).toBeGreaterThanOrEqual(2);
    expect(byStatus('INACTIVE').length).toBeLessThanOrEqual(3);
    for (const e of byStatus('INACTIVE')) expect(e.dateOfExit! < today).toBe(true);
    const admins = ds.users.filter((u) => u.roles.includes(Role.ADMIN) && u.status === 'ACTIVE');
    expect(admins.length).toBeGreaterThanOrEqual(2);
    const heads = ds.departments.map((d) => employeesById.get(d.head!.id));
    expect(heads.some((h) => h?.roles.includes(Role.MANAGER))).toBe(true);
    for (const e of ds.employees) {
      const hasReports = ds.employees.some(
        (r) => r.manager?.id === e.id && r.employmentStatus !== EmploymentStatus.INACTIVE,
      );
      expect(e.roles.includes(Role.MANAGER), e.id).toBe(hasReports);
    }
    const oldest = ds.employees.map((e) => e.dateOfJoining).sort()[0]!;
    expect(diffDays(today, oldest)).toBeLessThanOrEqual(6 * 366);
  });

  it('places a holiday in the past 90 days and in the next 60', () => {
    const offsets = ds.holidays.map((h) => diffDays(h.date, today));
    expect(offsets.some((d) => d < 0 && d >= -90)).toBe(true);
    expect(offsets.some((d) => d > 0 && d <= 60)).toBe(true);
  });

  it('keeps balances equal to the replayed ledger and to the requests', () => {
    const byBalance = new Map<string, typeof ds.leaveLedger>();
    for (const tx of ds.leaveLedger) {
      byBalance.set(tx.leaveBalanceId, [...(byBalance.get(tx.leaveBalanceId) ?? []), tx]);
    }
    for (const b of ds.leaveBalances) {
      const replayed = replayLedger(byBalance.get(b.id) ?? []);
      expect(
        {
          entitled: b.entitled,
          carriedForward: b.carriedForward,
          adjusted: b.adjusted,
          used: b.used,
          pending: b.pending,
        },
        b.id,
      ).toEqual(replayed);
      expect(b.available).toBe(available(b));
      // Unpaid leave does not track a balance: it only records DEDUCT (available goes < 0).
      if (b.requiresBalance) expect(b.available, b.id).toBeGreaterThanOrEqual(0);

      const mine = ds.leaveRequests.filter(
        (r) =>
          r.employee.id === b.employeeId &&
          r.leaveType.id === b.leaveType.id &&
          Number(r.startDate.slice(0, 4)) === b.leaveYear,
      );
      const sum = (s: string) =>
        mine.filter((r) => r.status === s).reduce((n, r) => n + r.totalDays, 0);
      expect(b.used, b.id).toBe(sum(LeaveStatus.APPROVED));
      expect(b.pending, b.id).toBe(b.requiresBalance ? sum(LeaveStatus.PENDING) : 0);
    }
    expect(ds.leaveLedger.some((t) => t.type === LeaveTransactionType.GRANT)).toBe(true);
    const balanceIds = new Set(ds.leaveBalances.map((b) => b.id));
    for (const tx of ds.leaveLedger) expect(balanceIds.has(tx.leaveBalanceId)).toBe(true);
    // Every current employee has the four current-year balances.
    const year = Number(today.slice(0, 4));
    for (const e of ds.employees.filter((x) => isCurrent(x.employmentStatus))) {
      expect(
        ds.leaveBalances.filter((b) => b.employeeId === e.id && b.leaveYear === year),
      ).toHaveLength(4);
    }
  });

  it('counts request days with the domain rule', () => {
    for (const r of ds.leaveRequests) {
      const { days } = countLeaveDays({
        ...r,
        weekendDays: ds.settings.weekendDays,
        holidays: ds.holidays,
        countHolidaysAndWeekends: false,
      });
      expect(r.totalDays, r.id).toBe(days);
      expect(r.totalDays).toBeGreaterThan(0);
    }
  });

  it('has no overlapping active leave per employee', () => {
    const active = ds.leaveRequests.filter((r) => isActiveLeaveStatus(r.status));
    for (const r of active) {
      const mine = active.filter((x) => x.employee.id === r.employee.id);
      expect(findOverlappingLeave(r, mine, r.id), r.id).toBeNull();
    }
  });

  it('queues pending requests at both approval steps', () => {
    const pending = ds.leaveRequests.filter((r) => r.status === LeaveStatus.PENDING);
    const current = (r: (typeof pending)[number]) =>
      r.approvalSteps.find((s) => s.stepOrder === r.currentStep);
    const atSam = pending.filter(
      (r) =>
        current(r)?.approverType === ApproverType.REPORTING_MANAGER &&
        current(r)?.assignedApprover?.userId === MANAGER_PERSONA.userId,
    );
    expect(atSam.length).toBeGreaterThanOrEqual(3);
    expect(atSam.map((r) => r.employee.id)).toContain(STAFF_PERSONA.employeeId);
    const atAdmin = pending.filter((r) => current(r)?.approverType === ApproverType.ORG_ADMIN);
    expect(atAdmin.length).toBeGreaterThanOrEqual(3);
    for (const r of pending) expect(r.startDate > yesterday).toBe(true);

    const team = new Set(
      ds.employees
        .filter((e) => e.manager?.id === MANAGER_PERSONA.employeeId)
        .map((e) => e.id as string),
    );
    const upcoming = ds.leaveRequests.filter(
      (r) =>
        r.status === LeaveStatus.APPROVED &&
        team.has(r.employee.id) &&
        diffDays(r.startDate, today) > 0 &&
        diffDays(r.startDate, today) <= 14,
    );
    expect(upcoming.length).toBeGreaterThanOrEqual(1);
  });

  it('keeps every workflow consistent (decided steps have actors, no self-approval)', () => {
    for (const r of ds.leaveRequests) {
      const applicant = employeesById.get(r.employee.id)?.userId;
      const actors = r.approvalSteps.flatMap((s) => (s.actedBy ? [s.actedBy.userId] : []));
      expect(new Set(actors).size, r.id).toBe(actors.length);
      expect(actors).not.toContain(applicant);
      if (r.status === LeaveStatus.APPROVED) {
        expect(
          r.approvalSteps.every((s) => s.status === 'APPROVED' || s.status === 'SKIPPED'),
        ).toBe(true);
        expect(r.decidedAt).not.toBeNull();
      }
      if (r.status === LeaveStatus.PENDING) expect(r.currentStep).not.toBeNull();
      else expect(r.currentStep).toBeNull();
      if (r.status === LeaveStatus.CANCELLED) expect(r.cancelledAt).not.toBeNull();
    }
  });

  it('puts no punches on holidays or weekends and ON_LEAVE on approved leave days', () => {
    for (const r of ds.attendance) {
      if (r.workDate === today) continue;
      const off = holidayDates.has(r.workDate) || isWeekendDay(r.workDate, ds.settings.weekendDays);
      expect(off, r.id).toBe(false);
      expect(r.workDate <= yesterday).toBe(true);
      expect(diffDays(today, r.workDate)).toBeLessThanOrEqual(90);
    }
    const byDay = new Map(ds.attendance.map((r) => [`${r.employeeId}|${r.workDate}`, r]));
    const leaveDays = new Set<string>();
    for (const req of ds.leaveRequests) {
      if (req.status !== LeaveStatus.APPROVED) continue;
      const { breakdown } = countLeaveDays({
        ...req,
        weekendDays: ds.settings.weekendDays,
        holidays: ds.holidays,
        countHolidaysAndWeekends: false,
      });
      for (const d of breakdown) {
        if (d.counted === 0 || d.date > yesterday || diffDays(today, d.date) > 90) continue;
        const key = `${req.employee.id}|${d.date}`;
        leaveDays.add(key);
        expect(byDay.get(key)?.status, key).toBe(AttendanceStatus.ON_LEAVE);
      }
    }
    for (const r of ds.attendance) {
      if (r.status === AttendanceStatus.ON_LEAVE) {
        expect(leaveDays.has(`${r.employeeId}|${r.workDate}`)).toBe(true);
        expect(r.checkInAt).toBeNull();
      }
    }
  });

  it('stores evaluations that equal the domain evaluateDay and workDateFor', () => {
    const now = startOfZonedDay(today, timeZone);
    const sample = ds.attendance;
    for (const r of sample) {
      const leave = r.status === AttendanceStatus.ON_LEAVE ? 1 : 0;
      const evaluation = evaluateDay(r, r.schedule, r.zoneId, {
        now,
        weekendDays: ds.settings.weekendDays,
        isHoliday: holidayDates.has(r.workDate),
        leavePortion: leave,
      });
      expect(
        {
          workedMinutes: r.workedMinutes,
          lateMinutes: r.lateMinutes,
          earlyDepartureMinutes: r.earlyDepartureMinutes,
          missingCheckout: r.missingCheckout,
          status: r.status,
        },
        r.id,
      ).toEqual(evaluation);
      if (r.checkInAt) expect(workDateFor(r.checkInAt, timeZone), r.id).toBe(r.workDate);
      expect(r.zoneId).toBe(timeZone);
    }
  });

  it('has a realistic attendance mix', () => {
    const past = ds.attendance.filter(
      (r) =>
        r.workDate < today && r.status !== AttendanceStatus.ON_LEAVE && r.source !== 'CORRECTION',
    );
    const share = (f: (r: (typeof past)[number]) => boolean) => past.filter(f).length / past.length;
    expect(share((r) => r.lateMinutes > 0)).toBeGreaterThan(0.04);
    expect(share((r) => r.lateMinutes > 0)).toBeLessThan(0.13);
    expect(share((r) => r.earlyDepartureMinutes > 0)).toBeGreaterThan(0.01);
    expect(share((r) => r.earlyDepartureMinutes > 0)).toBeLessThan(0.06);
    expect(share((r) => r.missingCheckout)).toBeGreaterThan(0.005);
    expect(share((r) => r.missingCheckout)).toBeLessThan(0.05);
    expect(share((r) => r.status === AttendanceStatus.ABSENT)).toBeLessThan(0.05);
    const onTime = share(
      (r) =>
        r.status === AttendanceStatus.PRESENT &&
        r.lateMinutes === 0 &&
        r.earlyDepartureMinutes === 0 &&
        !r.missingCheckout,
    );
    expect(onTime).toBeGreaterThan(0.78);
    expect(onTime).toBeLessThan(0.9);
  });

  it('leaves today open for Jordan and has Sam checked in', () => {
    const todays = ds.attendance.filter((r) => r.workDate === today);
    expect(todays.find((r) => r.employeeId === STAFF_PERSONA.employeeId)).toBeUndefined();
    const sam = todays.find((r) => r.employeeId === MANAGER_PERSONA.employeeId);
    expect(sam?.checkInAt).not.toBeNull();
    expect(sam?.checkOutAt).toBeNull();
    expect(sam?.missingCheckout).toBe(false);
  });

  it('uses a clock that agrees with zonedDateTimeToInstant', () => {
    const clock = createZoneClock(timeZone);
    for (let i = -120; i <= 60; i += 7) {
      const date = addDays(today, i);
      for (const time of ['00:00', '07:00', '09:30', '18:30']) {
        expect(clock.at(date, time)).toBe(zonedDateTimeToInstant(date, time, timeZone));
      }
    }
  });

  it('has corrections pending for Sam’s team and consistent with attendance', () => {
    const recordsById = new Map(ds.attendance.map((r) => [r.id, r]));
    const team = new Set(
      ds.employees
        .filter((e) => e.manager?.id === MANAGER_PERSONA.employeeId)
        .map((e) => e.id as string),
    );
    const pendingTeam = ds.corrections.filter(
      (c) => c.status === 'PENDING' && team.has(c.employee.id),
    );
    expect(pendingTeam.length).toBeGreaterThanOrEqual(2);
    expect(pendingTeam.map((c) => c.employee.id)).toContain(STAFF_PERSONA.employeeId);
    for (const c of ds.corrections) {
      const rec = recordsById.get(c.attendanceRecordId!);
      expect(rec?.workDate, c.id).toBe(c.workDate);
      expect(rec?.employeeId).toBe(c.employee.id);
      if (c.status === 'APPROVED') {
        expect(rec?.source).toBe('CORRECTION');
        expect(rec?.checkInAt).toBe(c.requestedCheckIn);
        expect(rec?.checkOutAt).toBe(c.requestedCheckOut);
        expect(c.reviewer).not.toBeNull();
      } else {
        expect(rec?.checkInAt).toBe(c.originalCheckIn);
        expect(rec?.checkOutAt).toBe(c.originalCheckOut);
      }
    }
  });

  it('gives each persona ~15 notifications with read and unread items', () => {
    for (const p of DEMO_PERSONAS) {
      const mine = ds.notifications.filter((n) => n.recipientUserId === p.userId);
      expect(mine.length, p.key).toBeGreaterThanOrEqual(12);
      expect(mine.length, p.key).toBeLessThanOrEqual(20);
      expect(mine.some((n) => n.readAt === null)).toBe(true);
      expect(mine.some((n) => n.readAt !== null)).toBe(true);
    }
    const sam = ds.notifications.filter((n) => n.recipientUserId === MANAGER_PERSONA.userId);
    expect(sam.some((n) => n.type === 'LEAVE_APPROVAL_REQUIRED')).toBe(true);
    const jordan = ds.notifications.filter((n) => n.recipientUserId === STAFF_PERSONA.userId);
    expect(jordan.some((n) => n.type === 'LEAVE_SUBMITTED')).toBe(true);
    const nowIso = startOfZonedDay(today, timeZone);
    for (const n of ds.notifications) {
      expect(n.createdAt < nowIso, n.id).toBe(true);
      if (n.readAt) expect(n.readAt > n.createdAt && n.readAt < nowIso).toBe(true);
    }
  });

  it('writes audit entries with actors, channels and correlation ids', () => {
    const actions = new Set(ds.auditLogs.map((a) => a.action));
    for (const a of [
      'EMPLOYEE_CREATED',
      'LEAVE_APPLIED',
      'LEAVE_APPROVED',
      'LEAVE_REJECTED',
      'CORRECTION_APPROVED',
      'SETTINGS_UPDATED',
    ]) {
      expect(actions.has(a as never), a).toBe(true);
    }
    expect(new Set(ds.auditLogs.map((a) => a.channel)).has('SYSTEM')).toBe(true);
    expect(new Set(ds.auditLogs.map((a) => a.channel)).has('WEB')).toBe(true);
    expect(ds.auditLogs.some((a) => a.override)).toBe(true);
    for (const a of ds.auditLogs) {
      expect(a.correlationId).toMatch(/^corr-[0-9a-f]{12}$/);
      expect(a.actorType === 'SYSTEM').toBe(a.actor === null);
    }
    const sorted = [...ds.auditLogs].sort((a, b) => (a.occurredAt < b.occurredAt ? -1 : 1));
    expect(sorted.map((a) => a.id)).toEqual(ds.auditLogs.map((a) => a.id));
  });

  it('resolves every foreign key', () => {
    const ids = (xs: readonly { id: string }[]) => new Set(xs.map((x) => x.id));
    const employees = ids(ds.employees);
    const users = ids(ds.users);
    const departments = ids(ds.departments);
    const designations = ids(ds.designations);
    const schedules = ids(ds.schedules);
    const leaveTypes = ids(ds.leaveTypes);
    const requests = ids(ds.leaveRequests);
    const records = ids(ds.attendance);
    const corrections = ids(ds.corrections);
    const holidays = ids(ds.holidays);
    const expectIn = (set: Set<string>, id: string | null | undefined, what: string) => {
      expect(id != null && set.has(id), `${what}: ${String(id)}`).toBe(true);
    };

    for (const e of ds.employees) {
      if (e.manager) expectIn(employees, e.manager.id, 'employee.manager');
      expectIn(departments, e.department?.id, 'employee.department');
      expectIn(designations, e.designation?.id, 'employee.designation');
      expectIn(schedules, e.workSchedule?.id, 'employee.workSchedule');
      expectIn(users, e.userId, 'employee.userId');
    }
    for (const u of ds.users) expectIn(employees, u.employeeId, 'user.employeeId');
    for (const d of ds.departments) expectIn(employees, d.head?.id, 'department.head');
    for (const d of ds.designations)
      if (d.parent) expectIn(designations, d.parent.id, 'designation.parent');
    for (const a of ds.scheduleAssignments) {
      expectIn(employees, a.employeeId, 'assignment.employee');
      expectIn(schedules, a.schedule.id, 'assignment.schedule');
    }
    expectIn(schedules, ds.settings.defaultScheduleId, 'settings.defaultSchedule');
    for (const r of ds.attendance) {
      expectIn(employees, r.employeeId, 'attendance.employee');
      expectIn(schedules, r.schedule?.scheduleId, 'attendance.schedule');
    }
    for (const c of ds.corrections) {
      expectIn(employees, c.employee.id, 'correction.employee');
      expectIn(records, c.attendanceRecordId, 'correction.record');
      if (c.reviewer) expectIn(users, c.reviewer.userId, 'correction.reviewer');
    }
    for (const r of ds.leaveRequests) {
      expectIn(employees, r.employee.id, 'request.employee');
      expectIn(leaveTypes, r.leaveType.id, 'request.leaveType');
      for (const s of r.approvalSteps) {
        if (s.assignedApprover) expectIn(users, s.assignedApprover.userId, 'step.assigned');
        if (s.actedBy) expectIn(users, s.actedBy.userId, 'step.actedBy');
      }
    }
    for (const p of ds.leavePolicies) expectIn(leaveTypes, p.leaveType.id, 'policy.leaveType');
    for (const b of ds.leaveBalances) {
      expectIn(employees, b.employeeId, 'balance.employee');
      expectIn(leaveTypes, b.leaveType.id, 'balance.leaveType');
    }
    for (const t of ds.leaveLedger) {
      if (t.leaveRequestId) expectIn(requests, t.leaveRequestId, 'ledger.request');
      if (t.actor) expectIn(users, t.actor.userId, 'ledger.actor');
    }
    const linkTargets: Record<string, Set<string>> = {
      LEAVE_REQUEST: requests,
      CORRECTION_REQUEST: corrections,
      ATTENDANCE_RECORD: records,
      HOLIDAY: holidays,
      EMPLOYEE: employees,
    };
    for (const n of ds.notifications) {
      expectIn(users, n.recipientUserId, 'notification.recipient');
      if (n.link)
        expectIn(linkTargets[n.link.entityType] ?? new Set(), n.link.entityId, 'notification.link');
    }
    for (const a of ds.auditLogs) {
      if (a.actor) expectIn(users, a.actor.userId, 'audit.actor');
      const target = linkTargets[a.entityType];
      if (target) expectIn(target, a.entityId, `audit.${a.entityType}`);
    }
    for (const s of ds.sessions) expectIn(users, s.userId, 'session.user');
  });
});
