import type { HrmsServices, LeaveApplicationInput } from '@hrms/data-access';
import { asSessionId, asUserId } from '@hrms/domain';
import type { LeaveRequest, PersonaKey } from '@hrms/domain';
import { generateDemoDataset } from '@hrms/mock-data';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FIXTURE_LEAVE_IDS, createDashboardsFixture, createTestMockAdapter } from '../testing';
import type { TestMockAdapter } from '../testing';
import { weekOf } from './dashboards.mock';

const T = FIXTURE_LEAVE_IDS.types;

let adapter: TestMockAdapter;
let s: HrmsServices;

beforeEach(async () => {
  adapter = await createTestMockAdapter({ seed: createDashboardsFixture });
  s = adapter.services;
});

afterEach(() => {
  adapter.dispose();
});

const as = (persona: PersonaKey) => s.auth.loginAsPersona(persona);

async function asEmployee(key: string): Promise<void> {
  await adapter.ctx.session.signIn({
    userId: asUserId(`usr-${key}`),
    sessionId: asSessionId(`ses-test-${key}`),
  });
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected a rejection');
}

const leaveInput = (
  leaveTypeId: LeaveApplicationInput['leaveTypeId'],
  startDate: string,
  endDate: string,
): LeaveApplicationInput => ({
  leaveTypeId,
  startDate,
  endDate,
  startSession: 'FULL',
  endSession: 'FULL',
  reason: 'Dashboard test.',
});

/**
 * Known leave state:
 * - Jordan: casual Wed 9 – Thu 10 Dec, approved by Sam → pending at the admin step.
 * - Riley: sick Mon 14 Dec → pending at the manager step (Sam).
 */
async function seedLeave(): Promise<{ jordan: LeaveRequest; riley: LeaveRequest }> {
  await as('staff');
  const applied = await s.leave.apply(leaveInput(T.casual, '2026-12-09', '2026-12-10'));
  await asEmployee('riley-chen');
  const riley = await s.leave.apply(leaveInput(T.sick, '2026-12-14', '2026-12-14'));
  await as('manager');
  const jordan = await s.leave.approve(applied.id, { comment: null, version: applied.version });
  return { jordan, riley };
}

describe('weekOf', () => {
  it('returns the Monday–Sunday week', () => {
    expect(weekOf('2026-12-07')).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    expect(weekOf('2026-12-13')).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    expect(weekOf('2026-12-10')).toEqual({ from: '2026-12-07', to: '2026-12-13' });
  });
});

describe('dashboards.staff', () => {
  it('aggregates the signed-in employee’s day, month, leave and holidays', async () => {
    await seedLeave();
    await as('staff');
    const view = await s.dashboards.staff();
    expect(view.date).toBe('2026-12-07');
    expect(view.profile.fullName).toBe('Jordan Lee');
    expect(view.today).toMatchObject({ date: '2026-12-07', canCheckIn: true, record: null });
    // Dec 1–7: Tue absent, Wed–Fri present (Thu late), Mon 7 not marked yet.
    expect(view.monthSummary).toMatchObject({ month: '2026-12', present: 3, late: 1, absent: 1 });
    expect(view.monthSummary).toEqual(await s.attendance.monthSummary('2026-12'));
    expect(view.balances).toEqual(await s.leave.myBalances());
    expect(view.balances.find((b) => b.leaveType.code === 'CASUAL')?.pending).toBe(2);
    expect(view.recentRequests.map((r) => r.startDate)).toEqual(['2026-12-09']);
    expect(view.pendingRequestCount).toBe(1);
    expect(view.upcomingHolidays.map((h) => h.date)).toEqual(['2026-12-25']);
    expect(view.unreadNotifications).toBe(await s.notifications.unreadCount());
    expect(view.latestNotifications.length).toBeLessThanOrEqual(5);
  });

  it('is open to every persona with an employee profile', async () => {
    for (const persona of ['staff', 'manager', 'admin'] as const) {
      await as(persona);
      await expect(s.dashboards.staff()).resolves.toMatchObject({ date: '2026-12-07' });
    }
  });

  it('needs a session', async () => {
    expect(await rejection(s.dashboards.staff())).toMatchObject({ kind: 'unauthenticated' });
  });
});

describe('dashboards.manager', () => {
  it('summarizes the direct reports today, the queues and the week', async () => {
    const { jordan, riley } = await seedLeave();
    await as('manager');
    const view = await s.dashboards.manager();
    // Team: Jordan, Riley, Taylor (Casey left on 30 Nov). Taylor checked in late; the
    // other two have not checked in yet.
    expect(view.kpis).toEqual({
      teamSize: 3,
      present: 1,
      late: 1,
      absent: 0,
      onLeave: 0,
      pendingApprovals: 1,
      pendingCorrections: 1,
    });
    expect(view.teamToday).toMatchObject({ total: 3, present: 1, late: 1, notMarked: 2 });
    expect(view.kpis.pendingApprovals).toBe(await s.approvals.pendingCount());
    expect(view.approvalQueue.map((r) => r.id)).toEqual([riley.id]);
    expect(view.week).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    expect(view.offThisWeek.map((e) => e.requestId)).toEqual([jordan.id]);
    expect(view.upcomingTeamLeaves.map((e) => e.requestId)).toEqual([jordan.id, riley.id]);
  });

  it('builds a working-day trend of the team (holiday and weekends skipped)', async () => {
    await as('manager');
    const { attendanceTrend } = await s.dashboards.manager();
    // 23 Nov – 6 Dec: ten weekdays minus the 30 Nov holiday.
    expect(attendanceTrend.map((p) => p.date)).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
    ]);
    const point = (date: string) => attendanceTrend.find((p) => p.date === date);
    // Thu 3 Dec: Jordan late; Riley and Taylor (joined 1 Dec) absent.
    expect(point('2026-12-03')).toEqual({
      date: '2026-12-03',
      present: 1,
      late: 1,
      absent: 2,
      onLeave: 0,
    });
    // Fri 4 Dec: Jordan and Riley present; Taylor absent.
    expect(point('2026-12-04')).toMatchObject({ present: 2, late: 0, absent: 1 });
  });

  it('is forbidden to staff', async () => {
    await as('staff');
    expect(await rejection(s.dashboards.manager())).toMatchObject({
      kind: 'forbidden',
      code: 'FORBIDDEN',
    });
  });
});

describe('dashboards.admin', () => {
  it('computes headcount, today, leave and activity from the tables', async () => {
    await seedLeave();
    await as('admin');
    const view = await s.dashboards.admin();
    expect(view.kpis).toEqual({
      totalEmployees: 7,
      activeEmployees: 5,
      onNoticeEmployees: 1,
      inactiveEmployees: 1,
      joinersThisMonth: 1,
      leaversThisMonth: 1,
      presentToday: 2,
      absentToday: 0,
      onLeaveToday: 0,
      pendingLeave: 2,
      pendingAdminApprovals: 1,
    });
    // The numbers agree with the pages they summarize.
    expect(view.kpis.pendingAdminApprovals).toBe(
      (await s.approvals.pending({})).page.totalElements,
    );
    const board = await s.attendance.organization({ date: '2026-12-07' });
    expect(view.todayCounts).toEqual(board.counts);
    expect(view.absenteesToday.map((a) => [a.employee.fullName, a.reason])).toEqual([
      ['Alex Morgan', 'NOT_CHECKED_IN'],
      ['Jordan Lee', 'NOT_CHECKED_IN'],
      ['Morgan Hale', 'NOT_CHECKED_IN'],
      ['Riley Chen', 'NOT_CHECKED_IN'],
    ]);
    const departments = await s.departments.listAll();
    expect(
      Object.fromEntries(view.departmentHeadcount.map((d) => [d.department.code, d.headcount])),
    ).toEqual(Object.fromEntries(departments.map((d) => [d.code, d.memberCount])));
    expect(view.departmentHeadcount.map((d) => [d.department.code, d.headcount])).toEqual([
      ['ENG', 4],
      ['FIN', 1],
      ['HR', 1],
    ]);
    expect(view.recentActivity).toEqual((await s.audit.list({ limit: 5 })).items);
    expect(view.recentActivity.map((a) => a.action)).toContain('LEAVE_STEP_APPROVED');
    // 7 Nov – 6 Dec: 20 weekdays minus the 30 Nov holiday.
    expect(view.attendanceTrend).toHaveLength(19);
  });

  it('counts approved days by leave type this year, and balance utilization', async () => {
    const { jordan } = await seedLeave();
    await as('admin');
    const before = await s.dashboards.admin();
    expect(before.leaveByType.map((t) => [t.name, t.days])).toEqual([
      ['Casual Leave', 0],
      ['Sick Leave', 0],
      ['Earned Leave', 0],
      ['Unpaid Leave', 0],
    ]);
    await s.leave.approve(jordan.id, { comment: null, version: jordan.version });
    const after = await s.dashboards.admin();
    expect(after.leaveByType[0]).toMatchObject({ name: 'Casual Leave', days: 2, requests: 1 });
    expect(after.kpis.pendingLeave).toBe(1);
    const casual = after.leaveUtilization.find((u) => u.leaveTypeId === T.casual);
    // 7 employees × 12 casual days; Jordan used 2.
    expect(casual).toMatchObject({ entitled: 84, used: 2 });
    expect(casual?.utilization).toBeCloseTo(2 / 84);
  });

  it('is forbidden to staff and managers', async () => {
    for (const persona of ['staff', 'manager'] as const) {
      await as(persona);
      expect(await rejection(s.dashboards.admin()), persona).toMatchObject({
        kind: 'forbidden',
        code: 'FORBIDDEN',
      });
    }
  });
});

describe('dashboards over the generated demo dataset', () => {
  it('builds the admin summary (48 employees) quickly', async () => {
    const dataset = generateDemoDataset({
      seed: 42,
      today: '2026-12-07',
      timeZone: 'Asia/Kolkata',
    });
    const generated = await createTestMockAdapter({ seed: () => dataset });
    try {
      await generated.services.auth.loginAsPersona('admin');
      const started = performance.now();
      const view = await generated.services.dashboards.admin();
      const elapsed = performance.now() - started;
      expect(view.kpis.totalEmployees).toBeGreaterThanOrEqual(48);
      expect(view.attendanceTrend.length).toBeGreaterThan(15);
      expect(view.kpis.pendingAdminApprovals).toBe(
        await generated.services.approvals.pendingCount(),
      );
      expect(elapsed).toBeLessThan(1500);
      await generated.services.auth.loginAsPersona('manager');
      const manager = await generated.services.dashboards.manager();
      expect(manager.kpis.teamSize).toBe(6);
    } finally {
      generated.dispose();
    }
  });
});
