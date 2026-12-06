import type { HrmsServices, LeaveApplicationInput } from '@hrms/data-access';
import { asSessionId, asUserId, replayLedger } from '@hrms/domain';
import type { LeaveBalance, LeaveRequest, PersonaKey } from '@hrms/domain';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  FIXTURE_IDS,
  FIXTURE_LEAVE_IDS,
  createFixtureDataset,
  createLeaveFixture,
  createTestMockAdapter,
} from '../testing';
import type { TestMockAdapter } from '../testing';

const T = FIXTURE_LEAVE_IDS.types;
const E = FIXTURE_IDS.employees;

let adapter: TestMockAdapter;
let s: HrmsServices;

beforeEach(async () => {
  adapter = await createTestMockAdapter({
    seed: () => createFixtureDataset(createLeaveFixture()),
  });
  s = adapter.services;
});

afterEach(() => {
  adapter.dispose();
});

const as = (persona: PersonaKey) => s.auth.loginAsPersona(persona);

/** Sign in as a non-persona fixture employee (`riley-chen`, `morgan-hale`, …). */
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

/** Monday 14 – Tuesday 15 Dec 2026 (FIXTURE_TODAY is Monday 7 Dec). */
const CASUAL_2_DAYS: LeaveApplicationInput = {
  leaveTypeId: T.casual,
  startDate: '2026-12-14',
  endDate: '2026-12-15',
  startSession: 'FULL',
  endSession: 'FULL',
  reason: 'Family visit.',
};

function balanceRow(employeeId: string, code: string): LeaveBalance {
  return adapter.db.getById('leaveBalances', FIXTURE_LEAVE_IDS.balance(employeeId, code));
}

/** Every stored balance equals the replay of its ledger (doc 04 §3 reconciliation). */
function expectLedgerConsistent(): void {
  for (const balance of adapter.db.get('leaveBalances')) {
    const rows = adapter.db.query('leaveLedger', (t) => t.leaveBalanceId === balance.id);
    const replayed = replayLedger(rows);
    expect(
      {
        entitled: balance.entitled,
        carriedForward: balance.carriedForward,
        adjusted: balance.adjusted,
        used: balance.used,
        pending: balance.pending,
      },
      balance.id,
    ).toEqual(replayed);
    expect(balance.available).toBe(
      replayed.entitled +
        replayed.carriedForward +
        replayed.adjusted -
        replayed.used -
        replayed.pending,
    );
  }
}

function availableOf(balances: readonly LeaveBalance[], code: string): number | undefined {
  return balances.find((b) => b.leaveType.code === code)?.available;
}

describe('leave: types, balances, preview', () => {
  it('lists active types and the persona balances in type order', async () => {
    await as('staff');
    expect((await s.leave.types()).map((t) => t.code)).toEqual([
      'CASUAL',
      'SICK',
      'EARNED',
      'UNPAID',
    ]);
    const balances = await s.leave.myBalances();
    expect(balances.map((b) => [b.leaveType.code, b.available])).toEqual([
      ['CASUAL', 12],
      ['SICK', 10],
      ['EARNED', 18],
      ['UNPAID', 0],
    ]);
  });

  it('previews days, balance impact and non-blocking warnings', async () => {
    await as('staff');
    const preview = await s.leave.preview(CASUAL_2_DAYS);
    expect(preview).toMatchObject({
      days: 2,
      balanceBefore: 12,
      balanceAfter: 10,
      canSubmit: true,
      requiresBalance: true,
    });

    // Thu 24 → Mon 28: Christmas (holiday) and the weekend are not counted.
    const xmas = await s.leave.preview({
      ...CASUAL_2_DAYS,
      startDate: '2026-12-24',
      endDate: '2026-12-28',
    });
    expect(xmas.days).toBe(2);
    expect(xmas.breakdown.map((d) => [d.date, d.kind, d.counted])).toEqual([
      ['2026-12-24', 'WORKING', 1],
      ['2026-12-25', 'HOLIDAY', 0],
      ['2026-12-26', 'WEEKEND', 0],
      ['2026-12-27', 'WEEKEND', 0],
      ['2026-12-28', 'WORKING', 1],
    ]);
    expect(xmas.warnings.map((w) => w.code)).toContain('INCLUDES_NON_WORKING_DAYS');

    const half = await s.leave.preview({
      ...CASUAL_2_DAYS,
      endDate: '2026-12-14',
      startSession: 'FIRST_HALF',
      endSession: 'FIRST_HALF',
    });
    expect(half).toMatchObject({ days: 0.5, balanceAfter: 11.5 });
  });

  it('reports blocking warnings instead of failing', async () => {
    await as('staff');
    const earnedHalf = await s.leave.preview({
      leaveTypeId: T.earned,
      startDate: '2026-12-21',
      endDate: '2026-12-21',
      startSession: 'FIRST_HALF',
      endSession: 'FIRST_HALF',
    });
    expect(earnedHalf.canSubmit).toBe(false);
    expect(earnedHalf.warnings.map((w) => w.code)).toContain('HALF_DAY_NOT_ALLOWED');

    const tooLong = await s.leave.preview({ ...CASUAL_2_DAYS, endDate: '2026-12-18' });
    expect(tooLong.warnings.map((w) => w.code)).toContain('MAX_CONSECUTIVE_EXCEEDED');

    const tooMuch = await s.leave.preview({
      ...CASUAL_2_DAYS,
      leaveTypeId: T.sick,
      startDate: '2026-12-08',
      endDate: '2026-12-23',
    });
    expect(tooMuch).toMatchObject({ days: 12, balanceAfter: -2, canSubmit: false });
    expect(tooMuch.warnings.map((w) => w.code)).toContain('INSUFFICIENT_LEAVE_BALANCE');
  });

  it('rejects an inactive or unknown leave type as a validation error', async () => {
    await as('staff');
    expect(
      await rejection(
        s.leave.preview({ ...CASUAL_2_DAYS, leaveTypeId: 'lt-nope' as typeof T.casual }),
      ),
    ).toMatchObject({ kind: 'validation', fieldErrors: [{ field: 'leaveTypeId' }] });
  });
});

describe('leave: apply and cancel keep the ledger exact', () => {
  it('apply reserves the days, starts the workflow, audits and notifies', async () => {
    await as('staff');
    const request = await s.leave.apply(CASUAL_2_DAYS);
    expect(request).toMatchObject({
      status: 'PENDING',
      totalDays: 2,
      currentStep: 1,
      employee: { id: E.staff },
      approvalSteps: [
        {
          stepOrder: 1,
          approverType: 'REPORTING_MANAGER',
          status: 'PENDING',
          assignedApprover: { userId: 'usr-sam-patel' },
        },
        { stepOrder: 2, approverType: 'ORG_ADMIN', status: 'WAITING', assignedApprover: null },
      ],
    });
    expect(balanceRow(E.staff, 'CASUAL')).toMatchObject({ pending: 2, used: 0, available: 10 });
    expect(availableOf(await s.leave.myBalances(), 'CASUAL')).toBe(10);
    expectLedgerConsistent();

    const audit = adapter.db.query('auditLogs', (a) => a.entityId === request.id);
    expect(audit.map((a) => a.action)).toEqual(['LEAVE_APPLIED']);
    const notes = adapter.db.query('notifications', (n) => n.link?.entityId === request.id);
    expect(notes.map((n) => [n.recipientUserId, n.type]).sort()).toEqual([
      ['usr-jordan-lee', 'LEAVE_SUBMITTED'],
      ['usr-sam-patel', 'LEAVE_APPROVAL_REQUIRED'],
    ]);
  });

  it('refuses overlapping leave and insufficient balance', async () => {
    await as('staff');
    await s.leave.apply(CASUAL_2_DAYS);
    expect(
      await rejection(
        s.leave.apply({
          ...CASUAL_2_DAYS,
          leaveTypeId: T.sick,
          startDate: '2026-12-15',
          endDate: '2026-12-16',
        }),
      ),
    ).toMatchObject({ kind: 'conflict', code: 'LEAVE_OVERLAP' });
    expect(
      await rejection(
        s.leave.apply({
          ...CASUAL_2_DAYS,
          leaveTypeId: T.sick,
          startDate: '2026-12-28',
          endDate: '2027-01-12',
        }),
      ),
    ).toMatchObject({ kind: 'validation', fieldErrors: [{ field: 'endDate' }] });
    expect(
      await rejection(
        s.leave.apply({
          ...CASUAL_2_DAYS,
          leaveTypeId: T.sick,
          startDate: '2026-12-16',
          endDate: '2026-12-31',
        }),
      ),
    ).toMatchObject({ code: 'INSUFFICIENT_LEAVE_BALANCE' });
    // Failed applications leave no trace.
    expect(balanceRow(E.staff, 'SICK')).toMatchObject({ pending: 0, available: 10 });
    expectLedgerConsistent();
  });

  it('cancelling a pending request releases the reservation', async () => {
    await as('staff');
    const request = await s.leave.apply(CASUAL_2_DAYS);
    const cancelled = await s.leave.cancel(request.id, {
      reason: 'Plans changed.',
      version: request.version,
    });
    expect(cancelled).toMatchObject({
      status: 'CANCELLED',
      currentStep: null,
      cancellationReason: 'Plans changed.',
    });
    expect(cancelled.approvalSteps.map((st) => st.status)).toEqual(['CANCELLED', 'CANCELLED']);
    expect(balanceRow(E.staff, 'CASUAL')).toMatchObject({ pending: 0, used: 0, available: 12 });
    const ledger = adapter.db.query('leaveLedger', (t) => t.leaveRequestId === request.id);
    expect(ledger.map((t) => [t.type, t.amount])).toEqual([
      ['RESERVE', 2],
      ['RELEASE', -2],
    ]);
    expectLedgerConsistent();
    // A cancelled request cannot be cancelled again.
    expect(
      await rejection(s.leave.cancel(request.id, { reason: null, version: cancelled.version })),
    ).toMatchObject({ code: 'INVALID_STATE_TRANSITION' });
  });

  it('a request in the next leave year opens that year’s balance with its entitlement', async () => {
    await as('staff');
    const request = await s.leave.apply({
      ...CASUAL_2_DAYS,
      startDate: '2027-01-04',
      endDate: '2027-01-05',
    });
    const opened = adapter.db.query(
      'leaveBalances',
      (b) => b.employeeId === E.staff && b.leaveType.id === T.casual && b.leaveYear === 2027,
    );
    expect(opened).toHaveLength(1);
    expect(opened[0]).toMatchObject({ entitled: 12, pending: 2, available: 10 });
    expect(request.totalDays).toBe(2);
    expectLedgerConsistent();
  });
});

describe('leave: two-step approval across personas', () => {
  async function applyAsJordan(): Promise<LeaveRequest> {
    await as('staff');
    return s.leave.apply(CASUAL_2_DAYS);
  }

  it('Staff applies → Manager approves → Admin approves → APPROVED with the balance deducted', async () => {
    const applied = await applyAsJordan();

    await as('manager');
    expect((await s.approvals.pending({})).items.map((r) => r.id)).toEqual([applied.id]);
    const step1 = await s.leave.approve(applied.id, {
      comment: 'Enjoy!',
      version: applied.version,
    });
    expect(step1).toMatchObject({ status: 'PENDING', currentStep: 2 });
    expect(step1.approvalSteps[0]).toMatchObject({
      status: 'APPROVED',
      actedBy: { userId: 'usr-sam-patel' },
      comment: 'Enjoy!',
      override: false,
    });
    expect(balanceRow(E.staff, 'CASUAL')).toMatchObject({ pending: 2, used: 0 });
    // Acting twice is refused, even with the fresh version.
    expect(
      await rejection(s.leave.approve(applied.id, { comment: null, version: step1.version })),
    ).toMatchObject({ code: 'INVALID_STATE_TRANSITION' });
    expect(await s.approvals.pendingCount()).toBe(0);

    await as('admin');
    expect((await s.approvals.pending({})).items.map((r) => r.id)).toEqual([applied.id]);
    const final = await s.leave.approve(applied.id, { comment: null, version: step1.version });
    expect(final).toMatchObject({ status: 'APPROVED', currentStep: null });
    expect(final.decidedAt).not.toBeNull();

    await as('staff');
    expect((await s.leave.get(applied.id)).status).toBe('APPROVED');
    expect(availableOf(await s.leave.myBalances(), 'CASUAL')).toBe(10);
    expect(balanceRow(E.staff, 'CASUAL')).toMatchObject({ pending: 0, used: 2, available: 10 });
    expectLedgerConsistent();

    const actions = adapter.db
      .query('auditLogs', (a) => a.entityId === applied.id)
      .map((a) => a.action);
    expect(actions).toEqual(['LEAVE_APPLIED', 'LEAVE_STEP_APPROVED', 'LEAVE_APPROVED']);
    const toJordan = adapter.db
      .query('notifications', (n) => n.recipientUserId === 'usr-jordan-lee')
      .map((n) => n.type);
    expect(toJordan).toEqual(['LEAVE_SUBMITTED', 'LEAVE_STEP_APPROVED', 'LEAVE_APPROVED']);
    const toAlex = adapter.db
      .query('notifications', (n) => n.recipientUserId === 'usr-alex-morgan')
      .map((n) => n.type);
    expect(toAlex).toEqual(['LEAVE_APPROVAL_REQUIRED']);
  });

  it('cancelling an approved leave before it starts restores the used days', async () => {
    const applied = await applyAsJordan();
    await as('manager');
    const step1 = await s.leave.approve(applied.id, { comment: null, version: applied.version });
    await as('admin');
    const approved = await s.leave.approve(applied.id, { comment: null, version: step1.version });
    await as('staff');
    const cancelled = await s.leave.cancel(applied.id, { reason: null, version: approved.version });
    expect(cancelled.status).toBe('CANCELLED');
    expect(balanceRow(E.staff, 'CASUAL')).toMatchObject({ pending: 0, used: 0, available: 12 });
    expect(
      adapter.db
        .query('leaveLedger', (t) => t.leaveRequestId === applied.id)
        .map((t) => [t.type, t.amount]),
    ).toEqual([
      ['RESERVE', 2],
      ['RELEASE', -2],
      ['DEDUCT', 2],
      ['RESTORE', -2],
    ]);
    expectLedgerConsistent();
  });

  it('reject needs a comment and releases the days', async () => {
    const applied = await applyAsJordan();
    await as('manager');
    expect(
      await rejection(s.leave.reject(applied.id, { comment: '  ', version: applied.version })),
    ).toMatchObject({ kind: 'validation', fieldErrors: [{ field: 'comment' }] });
    const rejected = await s.leave.reject(applied.id, {
      comment: 'Release week.',
      version: applied.version,
    });
    expect(rejected).toMatchObject({ status: 'REJECTED', currentStep: null });
    expect(rejected.approvalSteps.map((st) => st.status)).toEqual(['REJECTED', 'CANCELLED']);
    expect(balanceRow(E.staff, 'CASUAL')).toMatchObject({ pending: 0, available: 12 });
    expectLedgerConsistent();
    const last = adapter.db
      .query('notifications', (n) => n.recipientUserId === 'usr-jordan-lee')
      .at(-1);
    expect(last).toMatchObject({ type: 'LEAVE_REJECTED' });
    expect(last?.body).toContain('Release week.');
  });

  it('staff cannot approve; nobody approves their own request', async () => {
    const applied = await applyAsJordan();
    expect(
      await rejection(s.leave.approve(applied.id, { comment: null, version: applied.version })),
    ).toMatchObject({ kind: 'forbidden' });

    // Sam's own request: the step goes to Alex (his manager); Sam cannot act on it.
    await as('manager');
    const own = await s.leave.apply(CASUAL_2_DAYS);
    expect(own.approvalSteps[0]?.assignedApprover?.userId).toBe('usr-alex-morgan');
    expect(
      await rejection(s.leave.approve(own.id, { comment: null, version: own.version })),
    ).toMatchObject({ code: 'SELF_APPROVAL_NOT_ALLOWED' });
  });

  it('skips the manager step when there is no manager, and an admin cannot self-approve', async () => {
    await as('admin');
    const own = await s.leave.apply(CASUAL_2_DAYS);
    expect(own.approvalSteps.map((st) => [st.approverType, st.status])).toEqual([
      ['REPORTING_MANAGER', 'SKIPPED'],
      ['ORG_ADMIN', 'PENDING'],
    ]);
    expect(own.currentStep).toBe(2);
    expect((await s.approvals.pending({})).items).toEqual([]);
    expect(
      await rejection(s.leave.approve(own.id, { comment: null, version: own.version })),
    ).toMatchObject({ code: 'SELF_APPROVAL_NOT_ALLOWED' });
  });

  it('an admin may override a manager step (audited as override)', async () => {
    const applied = await applyAsJordan();
    await as('admin');
    // Not in the admin queue (it is Sam's step) …
    expect((await s.approvals.pending({})).items).toEqual([]);
    // … but the detail panel offers an override.
    expect(await s.approvals.context(applied.id)).toMatchObject({ canAct: true, isOverride: true });
    const step1 = await s.leave.approve(applied.id, { comment: null, version: applied.version });
    expect(step1.approvalSteps[0]).toMatchObject({ status: 'APPROVED', override: true });
    expect(adapter.db.query('auditLogs', (a) => a.entityId === applied.id).at(-1)).toMatchObject({
      action: 'LEAVE_STEP_APPROVED',
      override: true,
    });
    // The same admin cannot also take the final step.
    expect(
      await rejection(s.leave.approve(applied.id, { comment: null, version: step1.version })),
    ).toMatchObject({ code: 'INVALID_STATE_TRANSITION' });
  });

  it('deciding a cancelled request is INVALID_STATE_TRANSITION', async () => {
    const applied = await applyAsJordan();
    await as('staff');
    await s.leave.cancel(applied.id, { reason: null, version: applied.version });
    await as('manager');
    expect(
      await rejection(s.leave.approve(applied.id, { comment: null, version: applied.version })),
    ).toMatchObject({ code: 'INVALID_STATE_TRANSITION' });
  });
});

describe('leave: scope', () => {
  it('requests outside the scope are not found', async () => {
    await asEmployee('riley-chen');
    const riley = await s.leave.apply(CASUAL_2_DAYS);
    await asEmployee('morgan-hale');
    const morgan = await s.leave.apply(CASUAL_2_DAYS);

    await as('staff');
    expect(await rejection(s.leave.get(riley.id))).toMatchObject({ kind: 'not_found' });
    expect(await rejection(s.leave.employeeBalances(E.rileyChen))).toMatchObject({
      kind: 'not_found',
    });

    await as('manager');
    expect((await s.leave.get(riley.id)).id).toBe(riley.id);
    expect(await rejection(s.leave.get(morgan.id))).toMatchObject({ kind: 'not_found' });
    expect((await s.leave.employeeRequests(E.rileyChen, {})).page.totalElements).toBe(1);
    // A manager cannot cancel a report's leave.
    expect(
      await rejection(s.leave.cancel(riley.id, { reason: null, version: riley.version })),
    ).toMatchObject({ kind: 'forbidden' });

    await as('admin');
    expect((await s.leave.get(morgan.id)).id).toBe(morgan.id);
    expect((await s.approvals.pending({})).items.map((r) => r.id)).toEqual([morgan.id]);
  });

  it('myRequests filters, sorts and pages through the service', async () => {
    await as('staff');
    await s.leave.apply(CASUAL_2_DAYS);
    const sick = await s.leave.apply({
      ...CASUAL_2_DAYS,
      leaveTypeId: T.sick,
      startDate: '2026-12-21',
      endDate: '2026-12-21',
    });
    await s.leave.cancel(sick.id, { reason: null, version: sick.version });
    const page = await s.leave.myRequests({ sort: [{ field: 'startDate', direction: 'asc' }] });
    expect(page.items.map((r) => r.startDate)).toEqual(['2026-12-14', '2026-12-21']);
    expect((await s.leave.myRequests({ status: 'CANCELLED' })).items.map((r) => r.id)).toEqual([
      sick.id,
    ]);
    expect((await s.leave.myRequests({ leaveTypeId: T.casual })).page.totalElements).toBe(1);
    expect(
      (await s.leave.myRequests({ from: '2026-12-16', to: '2026-12-31' })).page.totalElements,
    ).toBe(1);
    expect((await s.leave.myRequests({ size: 1, page: 1 })).items).toHaveLength(1);
  });
});

describe('approvals', () => {
  it('history lists the caller’s decisions; context shows balance and team overlap', async () => {
    await asEmployee('riley-chen');
    const riley = await s.leave.apply({ ...CASUAL_2_DAYS, endDate: '2026-12-14' });
    await as('staff');
    const jordan = await s.leave.apply(CASUAL_2_DAYS);

    await as('manager');
    expect(await s.approvals.pendingCount()).toBe(2);
    expect((await s.approvals.pending({ q: 'jordan' })).items.map((r) => r.id)).toEqual([
      jordan.id,
    ]);
    expect((await s.approvals.pending({ step: 'ORG_ADMIN' })).page.totalElements).toBe(0);
    const context = await s.approvals.context(jordan.id);
    expect(context).toMatchObject({
      canAct: true,
      isOverride: false,
      balance: { leaveType: { code: 'CASUAL' }, pending: 2, available: 10 },
    });
    expect(context.teamOverlaps.map((e) => e.requestId)).toEqual([riley.id]);

    await s.leave.approve(jordan.id, { comment: null, version: jordan.version });
    await s.leave.reject(riley.id, { comment: 'Coverage.', version: riley.version });
    const history = await s.approvals.history({});
    expect(history.items.map((r) => r.id).sort()).toEqual([jordan.id, riley.id].sort());
    expect((await s.approvals.history({ decision: 'REJECTED' })).items.map((r) => r.id)).toEqual([
      riley.id,
    ]);
    expect((await s.approvals.context(jordan.id)).canAct).toBe(false);
  });

  it('staff has no approval queue', async () => {
    await as('staff');
    expect(await rejection(s.approvals.pending({}))).toMatchObject({ kind: 'forbidden' });
    expect(await rejection(s.approvals.pendingCount())).toMatchObject({ kind: 'forbidden' });
  });
});

describe('leave calendar', () => {
  it('limits the scope by permission and overlays holidays', async () => {
    await asEmployee('riley-chen');
    await s.leave.apply(CASUAL_2_DAYS);
    await asEmployee('morgan-hale');
    await s.leave.apply(CASUAL_2_DAYS);
    await as('staff');
    await s.leave.apply({ ...CASUAL_2_DAYS, startDate: '2026-12-16', endDate: '2026-12-16' });

    const range = { from: '2026-12-01', to: '2026-12-31' };
    const self = await s.leave.calendar({ ...range, scope: 'self' });
    expect(self.entries.map((e) => e.employee.id)).toEqual([E.staff]);
    expect(self.holidays.map((h) => h.name)).toEqual(['Christmas Day']);
    expect(await rejection(s.leave.calendar({ ...range, scope: 'team' }))).toMatchObject({
      kind: 'forbidden',
    });

    await as('manager');
    const team = await s.leave.calendar({ ...range, scope: 'team' });
    expect(team.entries.map((e) => e.employee.id).sort()).toEqual([E.rileyChen, E.staff].sort());
    expect(await rejection(s.leave.calendar({ ...range, scope: 'org' }))).toMatchObject({
      kind: 'forbidden',
    });

    await as('admin');
    const org = await s.leave.calendar({ ...range, scope: 'org' });
    expect(org.entries).toHaveLength(3);
    expect(
      (
        await s.leave.calendar({
          ...range,
          scope: 'org',
          departmentId: FIXTURE_IDS.departments.finance,
        })
      ).entries.map((e) => e.employee.id),
    ).toEqual([E.morganHale]);
    expect(
      (await s.leave.calendar({ ...range, scope: 'org', includePending: false })).entries,
    ).toEqual([]);
  });
});

describe('leave balance adjustment', () => {
  it('admins adjust with a note; the ledger replays', async () => {
    await as('admin');
    const balance = balanceRow(E.staff, 'CASUAL');
    const after = await s.leave.adjustBalance(balance.id, {
      delta: 1.5,
      note: 'Comp-off',
      version: balance.version,
    });
    expect(after).toMatchObject({ adjusted: 1.5, available: 13.5 });
    expect((await s.leave.balanceLedger(balance.id)).map((t) => t.type)).toEqual([
      'GRANT',
      'ADJUST',
    ]);
    expectLedgerConsistent();
    await as('manager');
    expect(
      await rejection(
        s.leave.adjustBalance(balance.id, { delta: 1, note: 'x', version: after.version }),
      ),
    ).toMatchObject({ kind: 'forbidden' });
  });
});

describe('leave types and policies', () => {
  it('are admin-only', async () => {
    await as('manager');
    expect(await rejection(s.leaveTypes.list())).toMatchObject({ kind: 'forbidden' });
    expect(await rejection(s.leavePolicies.list())).toMatchObject({ kind: 'forbidden' });
  });

  it('create, rename, deactivate a type; policies with version checks', async () => {
    await as('admin');
    const created = await s.leaveTypes.create({
      code: 'study',
      name: 'Study Leave',
      description: null,
      isPaid: true,
      requiresBalance: true,
      allowHalfDay: false,
    });
    expect(created).toMatchObject({ code: 'STUDY', status: 'ACTIVE', version: 1 });
    expect(
      await rejection(s.leaveTypes.create({ ...created, code: 'CASUAL', name: 'Another' })),
    ).toMatchObject({ kind: 'validation', fieldErrors: [{ field: 'code' }] });

    const policy = await s.leavePolicies.create({
      leaveTypeId: created.id,
      annualEntitlement: 5,
      accrualMethod: 'ANNUAL_UPFRONT',
      carryForwardMax: 0,
      maxConsecutiveDays: null,
      minNoticeDays: 0,
      allowNegativeBalance: false,
      countHolidaysAndWeekends: false,
      effectiveFrom: '2026-01-01',
    });
    const { id: _id, leaveType: _type, version, ...fields } = policy;
    const updated = await s.leavePolicies.update(policy.id, {
      ...fields,
      leaveTypeId: created.id,
      annualEntitlement: 6,
      version,
    });
    expect(updated).toMatchObject({ annualEntitlement: 6, version: 2 });
    expect(
      await rejection(
        s.leavePolicies.update(policy.id, { ...fields, leaveTypeId: created.id, version }),
      ),
    ).toMatchObject({ code: 'VERSION_CONFLICT' });

    // A new type can be applied for: the balance opens with the policy entitlement.
    await as('staff');
    expect((await s.leave.types()).map((t) => t.code)).toContain('STUDY');
    const preview = await s.leave.preview({ ...CASUAL_2_DAYS, leaveTypeId: created.id });
    expect(preview).toMatchObject({ balanceBefore: 6, balanceAfter: 4 });

    await as('admin');
    await s.leaveTypes.deactivate(created.id, { version: created.version });
    await as('staff');
    expect((await s.leave.types()).map((t) => t.code)).not.toContain('STUDY');

    await as('admin');
    const actions = adapter.db
      .query('auditLogs', (a) => a.entityType === 'LEAVE_TYPE' || a.entityType === 'LEAVE_POLICY')
      .map((a) => a.action);
    expect(actions).toEqual([
      'LEAVE_TYPE_CREATED',
      'LEAVE_POLICY_CREATED',
      'LEAVE_POLICY_UPDATED',
      'LEAVE_TYPE_DEACTIVATED',
    ]);
  });
});
