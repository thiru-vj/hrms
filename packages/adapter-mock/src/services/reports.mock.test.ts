import type { PersonaKey } from '@hrms/domain';
import { afterEach, describe, expect, it } from 'vitest';
import {
  FIXTURE_IDS,
  FIXTURE_LEAVE_IDS,
  createReportsFixture,
  createTestMockAdapter,
} from '../testing';
import type { TestMockAdapter } from '../testing';

let adapter: TestMockAdapter | undefined;

afterEach(() => {
  adapter?.dispose();
  adapter = undefined;
});

async function as(persona: PersonaKey) {
  adapter = await createTestMockAdapter({ seed: () => createReportsFixture() });
  await adapter.services.auth.loginAsPersona(persona);
  return adapter;
}

const WEEK = { from: '2026-12-01', to: '2026-12-04' } as const;
const TEAM = ['Casey Diaz', 'Jordan Lee', 'Riley Chen', 'Taylor Brooks'];
const BOM = '﻿';

describe('reports.run: figures on the fixture', () => {
  it('daily attendance: one row per employee and day, statuses from the attendance read model', async () => {
    const { services } = await as('manager');
    const page = await services.reports.run('attendance', WEEK, {
      size: 100,
      sort: [
        { field: 'date', direction: 'asc' },
        { field: 'fullName', direction: 'asc' },
      ],
    });
    expect(page.page.totalElements).toBe(16);
    const cell = (date: string, name: string) =>
      page.items.find((r) => r.date === date && r.fullName === name);
    expect(cell('2026-12-01', 'Jordan Lee')).toMatchObject({ status: 'ABSENT' });
    expect(cell('2026-12-02', 'Jordan Lee')).toMatchObject({
      status: 'PRESENT',
      missingCheckout: true,
    });
    expect(cell('2026-12-03', 'Jordan Lee')).toMatchObject({
      status: 'PRESENT',
      lateMinutes: 22,
      workedMinutes: 523,
      department: 'Engineering',
      employeeCode: 'EMP-00003',
    });
    expect(cell('2026-12-03', 'Casey Diaz')).toMatchObject({ status: 'ON_LEAVE' });
    expect(cell('2026-12-04', 'Taylor Brooks')).toMatchObject({ status: 'ABSENT' });

    const summary = await services.reports.summary('attendance', WEEK);
    expect(summary).toEqual({
      title: 'Working days by status',
      unit: 'days',
      totalRows: 16,
      buckets: [
        { key: 'PRESENT', label: 'Present', value: 5 },
        { key: 'HALF_DAY', label: 'Half day', value: 0 },
        { key: 'ABSENT', label: 'Absent', value: 9 },
        { key: 'ON_LEAVE', label: 'On leave', value: 2 },
      ],
    });
  });

  it('daily attendance: status chips (LATE, NOT_MARKED) and an employee filter; no future days', async () => {
    const { services } = await as('manager');
    const late = await services.reports.run('attendance', { ...WEEK, status: 'LATE' });
    expect(late.items.map((r) => `${r.date} ${r.fullName}`)).toEqual(['2026-12-03 Jordan Lee']);
    const range = { from: '2026-12-07', to: '2026-12-31' };
    const notMarked = await services.reports.run('attendance', { ...range, status: 'NOT_MARKED' });
    // Today only (future days are not reported): Casey, Jordan and Riley have no record yet.
    expect(notMarked.items.map((r) => r.fullName).sort()).toEqual([
      'Casey Diaz',
      'Jordan Lee',
      'Riley Chen',
    ]);
    const jordan = await services.reports.run('attendance', {
      ...WEEK,
      employeeId: FIXTURE_IDS.employees.staff,
    });
    expect(jordan.page.totalElements).toBe(4);
  });

  it('monthly attendance: month-to-date totals and rate per employee', async () => {
    const { services } = await as('manager');
    const page = await services.reports.run('attendance-monthly', { month: '2026-12' });
    expect(page.items.map((r) => r.fullName)).toEqual(TEAM);
    expect(page.items.find((r) => r.fullName === 'Jordan Lee')).toEqual({
      month: '2026-12',
      employeeCode: 'EMP-00003',
      fullName: 'Jordan Lee',
      department: 'Engineering',
      workingDays: 5,
      present: 3,
      late: 1,
      halfDay: 0,
      absent: 1,
      onLeave: 0,
      totalWorkedMinutes: 1078,
      attendanceRate: 0.6,
    });
    expect(page.items.find((r) => r.fullName === 'Casey Diaz')).toMatchObject({
      onLeave: 2,
      absent: 2,
      attendanceRate: 0,
    });
  });

  it('leave utilization: balances of the year with utilization = used / granted', async () => {
    const { services } = await as('admin');
    const page = await services.reports.run(
      'leave-utilization',
      { year: 2026, leaveTypeId: FIXTURE_LEAVE_IDS.types.casual },
      { sort: [{ field: 'used', direction: 'desc' }] },
    );
    expect(page.page.totalElements).toBe(7);
    expect(page.items[0]).toEqual({
      employeeCode: 'EMP-00006',
      fullName: 'Casey Diaz',
      department: 'Engineering',
      leaveType: 'Casual Leave',
      leaveYear: 2026,
      entitled: 12,
      carriedForward: 0,
      adjusted: 0,
      used: 2,
      pending: 0,
      available: 10,
      utilization: 2 / 12,
    });
    expect((await services.reports.run('leave-utilization', { year: 2025 })).items).toEqual([]);
    const summary = await services.reports.summary('leave-utilization', { year: 2026 });
    expect(summary.buckets[0]).toEqual({ key: 'Casual Leave', label: 'Casual Leave', value: 2 });
    expect(summary.totalRows).toBe(28);
  });

  it('departments: headcount, present today and month-to-date attendance rate', async () => {
    const { services } = await as('admin');
    const page = await services.reports.run('departments', {});
    expect(page.items.map((r) => r.departmentCode)).toEqual(['ENG', 'FIN', 'HR']);
    expect(page.items[0]).toEqual({
      departmentCode: 'ENG',
      name: 'Engineering',
      head: 'Sam Patel',
      headcount: 5,
      active: 5,
      onNotice: 0,
      presentToday: 2,
      onLeaveToday: 0,
      // (Sam 2 + Jordan 3 + Riley 2 + Taylor 1 + Casey 0) / (5 people × 5 working days)
      attendanceRate: 0.32,
    });
    const onLeaveDay = await services.reports.run('departments', { date: '2026-12-03' });
    expect(onLeaveDay.items[0]).toMatchObject({ onLeaveToday: 1, presentToday: 2 });
  });

  it('availability: available / leave / weekly off per day, including future days', async () => {
    const { services } = await as('manager');
    const range = { from: '2026-11-30', to: '2026-12-06' };
    const page = await services.reports.run('availability', range, { size: 100 });
    const cell = (date: string, name: string) =>
      page.items.find((r) => r.date === date && r.fullName === name)?.availability;
    expect(cell('2026-11-30', 'Jordan Lee')).toBe('HOLIDAY');
    expect(cell('2026-12-03', 'Casey Diaz')).toBe('ON_LEAVE');
    expect(
      page.items.find((r) => r.date === '2026-12-03' && r.fullName === 'Casey Diaz'),
    ).toMatchObject({
      leaveType: 'Casual Leave',
    });
    expect(cell('2026-12-05', 'Riley Chen')).toBe('WEEKLY_OFF');
    expect(cell('2026-12-01', 'Riley Chen')).toBe('AVAILABLE');
    const summary = await services.reports.summary('availability', range);
    expect(Object.fromEntries(summary.buckets.map((b) => [b.key, b.value]))).toEqual({
      AVAILABLE: 14,
      HALF_DAY_LEAVE: 0,
      ON_LEAVE: 2,
      HOLIDAY: 4,
      WEEKLY_OFF: 8,
    });
  });

  it('employees: filters, sorting by any row key and the department summary', async () => {
    const { services } = await as('admin');
    const all = await services.reports.run(
      'employees',
      {},
      { sort: [{ field: 'employeeCode', direction: 'desc' }] },
    );
    expect(all.page.totalElements).toBe(7);
    expect(all.items[0]).toMatchObject({
      employeeCode: 'EMP-00007',
      fullName: 'Morgan Hale',
      manager: 'Alex Morgan',
      designation: 'Accountant',
      dateOfExit: null,
    });
    const finance = await services.reports.run('employees', {
      departmentId: FIXTURE_IDS.departments.finance,
    });
    expect(finance.items.map((r) => r.fullName)).toEqual(['Morgan Hale']);
    expect((await services.reports.run('employees', { q: 'riley' })).items).toHaveLength(1);
    const summary = await services.reports.summary('employees', {});
    expect(summary.buckets).toEqual([
      { key: 'Engineering', label: 'Engineering', value: 5 },
      { key: 'Finance', label: 'Finance', value: 1 },
      { key: 'Human Resources', label: 'Human Resources', value: 1 },
    ]);
  });

  it('pages with the ListQuery semantics (0-based, capped size)', async () => {
    const { services } = await as('manager');
    const second = await services.reports.run('attendance', WEEK, { page: 1, size: 5 });
    expect(second.page).toEqual({ number: 1, size: 5, totalElements: 16, totalPages: 4 });
    expect(second.items).toHaveLength(5);
  });
});

describe('reports: scope per persona', () => {
  it('manager sees only direct reports; admin sees the organization', async () => {
    const manager = await as('manager');
    const team = await manager.services.reports.run('employees', {});
    expect(team.items.map((r) => r.fullName)).toEqual(TEAM);
    // An employee outside the team simply matches nothing.
    const outside = await manager.services.reports.run('attendance', {
      ...WEEK,
      employeeId: FIXTURE_IDS.employees.morganHale,
    });
    expect(outside.items).toEqual([]);
    manager.dispose();

    const admin = await as('admin');
    expect((await admin.services.reports.run('employees', {})).page.totalElements).toBe(7);
  });

  it.each([
    'employees',
    'attendance',
    'attendance-monthly',
    'leave-utilization',
    'departments',
    'availability',
  ] as const)('staff → forbidden (%s)', async (type) => {
    const { services } = await as('staff');
    await expect(services.reports.run(type, {} as never)).rejects.toMatchObject({
      kind: 'forbidden',
      code: 'FORBIDDEN',
    });
    await expect(services.reports.exportCsv(type, {} as never)).rejects.toMatchObject({
      kind: 'forbidden',
    });
  });

  it('the departments report is organization-only (manager → forbidden)', async () => {
    const { services } = await as('manager');
    await expect(services.reports.run('departments', {})).rejects.toMatchObject({
      kind: 'forbidden',
    });
  });

  it('signed out → unauthenticated; unknown type → not_found', async () => {
    const signedOut = await createTestMockAdapter({ seed: () => createReportsFixture() });
    adapter = signedOut;
    await expect(signedOut.services.reports.run('employees', {})).rejects.toMatchObject({
      kind: 'unauthenticated',
    });
    await signedOut.services.auth.loginAsPersona('admin');
    await expect(
      signedOut.services.reports.run('headcount' as never, {} as never),
    ).rejects.toMatchObject({ kind: 'not_found' });
  });

  it('validates filters', async () => {
    const { services } = await as('admin');
    await expect(
      services.reports.run('attendance', { from: '2026-12-10', to: '2026-12-01' }),
    ).rejects.toMatchObject({ code: 'INVALID_DATE_RANGE' });
    await expect(
      services.reports.run('attendance', { from: '2025-01-01', to: '2026-12-31' }),
    ).rejects.toMatchObject({ kind: 'validation' });
    await expect(
      services.reports.run('attendance-monthly', { month: '2026-13' }),
    ).rejects.toMatchObject({ kind: 'validation', fieldErrors: [{ field: 'month' }] });
    await expect(services.reports.run('leave-utilization', { year: 26 })).rejects.toMatchObject({
      kind: 'validation',
      fieldErrors: [{ field: 'year' }],
    });
  });
});

describe('reports.exportCsv', () => {
  it('exports every filtered row (not one page) with headers, a filename and an audit entry', async () => {
    const { services, db } = await as('manager');
    const csv = await services.reports.exportCsv('attendance', WEEK);
    expect(csv.filename).toBe('attendance_2026-12-01_2026-12-04.csv');
    expect(csv.mimeType).toBe('text/csv');
    expect(csv.content.startsWith(BOM)).toBe(true);
    const lines = csv.content.slice(1).split('\r\n');
    expect(lines[0]).toBe(
      'Date,Employee code,Name,Department,Status,Check-in,Check-out,Worked minutes,Late minutes,Early departure minutes,Missing check-out',
    );
    expect(lines).toHaveLength(1 + 16);
    // Default order: newest date first, then name.
    expect(lines[1]).toMatch(
      /^2026-12-04,EMP-00006,Casey Diaz,Engineering,ON_LEAVE,,,0,0,0,false$/,
    );

    const audit = db.get('auditLogs').filter((a) => a.action === 'REPORT_EXPORTED');
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      entityType: 'REPORT',
      entityId: 'attendance',
      entityLabel: 'Daily attendance · attendance_2026-12-01_2026-12-04.csv',
      actor: { userId: 'usr-sam-patel' },
      changes: [
        { field: 'filters', before: null, after: WEEK },
        { field: 'scope', before: null, after: 'team' },
        { field: 'rows', before: null, after: 16 },
      ],
    });
  });

  it('exports more than one page (> 100 rows)', async () => {
    const { services } = await as('admin');
    const csv = await services.reports.exportCsv('availability', {
      from: '2026-11-01',
      to: '2026-11-30',
    });
    expect(csv.content.split('\r\n')).toHaveLength(1 + 7 * 30);
    expect(csv.filename).toBe('availability_2026-11-01_2026-11-30.csv');
  });

  it('escapes commas, quotes and line breaks, and neutralizes spreadsheet formulas', async () => {
    const { services, db } = await as('admin');
    db.update('employees', FIXTURE_IDS.employees.rileyChen, {
      fullName: 'Chen, "Riley"\nJr',
      workEmail: '=HYPERLINK("http://evil.example")',
    });
    db.update('employees', FIXTURE_IDS.employees.morganHale, { fullName: '+Morgan' });
    const csv = await services.reports.exportCsv('employees', {});
    expect(csv.filename).toBe('employees_2026-12-07.csv');
    expect(csv.content).toContain(
      `EMP-00004,"Chen, ""Riley""\nJr","'=HYPERLINK(""http://evil.example"")",Engineering`,
    );
    expect(csv.content).toContain("EMP-00007,'+Morgan,");
    // Numbers are never prefixed.
    const monthly = await services.reports.exportCsv('attendance-monthly', { month: '2026-12' });
    expect(monthly.filename).toBe('attendance-monthly_2026-12.csv');
    expect(monthly.content).toContain(
      '2026-12,EMP-00003,Jordan Lee,Engineering,5,3,1,0,1,0,1078,0.6',
    );
  });

  it('names the leave and departments exports by year and date', async () => {
    const { services } = await as('admin');
    expect((await services.reports.exportCsv('leave-utilization', { year: 2026 })).filename).toBe(
      'leave-utilization_2026.csv',
    );
    const departments = await services.reports.exportCsv('departments', {});
    expect(departments.filename).toBe('departments_2026-12-07.csv');
    expect(departments.content).toContain('ENG,Engineering,Sam Patel,5,5,0,2,0,0.32');
  });
});
