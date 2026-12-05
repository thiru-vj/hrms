/**
 * Leave types, policies, balances, the ledger and ~60 requests.
 *
 * Nothing here writes a status or a balance directly. Every request is replayed in
 * chronological order through the domain rules:
 *
 *   assessLeaveApplication → submit + reserve → approveStep / reject / cancel
 *                                             → deduct / release / restore
 *
 * so the stored balances always equal `replayLedger(ledger)` and no employee ends up with
 * overlapping active leave. A request the rules refuse (overlap, balance, notice) is dropped.
 */
import {
  AccrualMethod,
  ApproverType,
  EmploymentStatus,
  LeaveSession,
  LeaveStatus,
  LeaveTypeCode,
  RecordStatus,
  UserStatus,
  approvalRight,
  approveStep,
  assessLeaveApplication,
  asLeaveBalanceId,
  asLeavePolicyId,
  asLeaveRequestId,
  asLeaveTransactionId,
  asLeaveTypeId,
  asApprovalStepId,
  cancel,
  carryForward,
  countLeaveDays,
  currentPendingStep,
  deduct,
  findOverlappingLeave,
  grant,
  leaveYearOf,
  reject,
  release,
  reserve,
  restore,
  submit,
} from '@hrms/domain';
import type {
  ActorRef,
  ApprovalPolicySnapshot,
  ApprovalStep,
  BalanceChange,
  CompanySettings,
  EmployeeId,
  Holiday,
  IsoDate,
  IsoInstant,
  LeaveBalance,
  LeaveBalanceTransaction,
  LeavePolicy,
  LeaveRequest,
  LeaveRequestId,
  LeaveType,
  LeaveTypeRef,
  LeaveWorkflow,
  UserId,
  WorkflowActor,
  WorkflowManager,
  User,
} from '@hrms/domain';
import { addDays, isWeekendDay, yearOf } from '@hrms/shared-utils';
import type { EmployeeRow } from '../dataset';
import type { Rng } from '../random';
import { weighted } from '../random';
import type { SeedContext } from './context';

import { isCurrentEmployee } from './departments';
import { employeeIdFor } from './employees';
import { actorRef, employeeRef, seq, shortId } from './refs';

// ---------------------------------------------------------------------------------------
// Types and policies
// ---------------------------------------------------------------------------------------

interface LeaveTypeDef {
  code: LeaveTypeCode;
  name: string;
  description: string;
  isPaid: boolean;
  requiresBalance: boolean;
  allowHalfDay: boolean;
  entitlement: number;
  accrual: AccrualMethod;
  carryForwardMax: number;
  maxConsecutiveDays: number | null;
  minNoticeDays: number;
}

export const LEAVE_TYPE_DEFS: readonly LeaveTypeDef[] = [
  {
    code: LeaveTypeCode.CASUAL,
    name: 'Casual Leave',
    description: 'Short personal time off for errands, appointments and family matters.',
    isPaid: true,
    requiresBalance: true,
    allowHalfDay: true,
    entitlement: 12,
    accrual: AccrualMethod.ANNUAL_UPFRONT,
    carryForwardMax: 0,
    maxConsecutiveDays: 3,
    minNoticeDays: 1,
  },
  {
    code: LeaveTypeCode.SICK,
    name: 'Sick Leave',
    description: 'Time off when you or someone you care for is unwell.',
    isPaid: true,
    requiresBalance: true,
    allowHalfDay: true,
    entitlement: 10,
    accrual: AccrualMethod.ANNUAL_UPFRONT,
    carryForwardMax: 0,
    maxConsecutiveDays: null,
    minNoticeDays: 0,
  },
  {
    code: LeaveTypeCode.EARNED,
    name: 'Earned Leave',
    description: 'Planned vacation. Unused days carry forward up to the policy limit.',
    isPaid: true,
    requiresBalance: true,
    allowHalfDay: false,
    entitlement: 18,
    accrual: AccrualMethod.ANNUAL_UPFRONT,
    carryForwardMax: 5,
    maxConsecutiveDays: 15,
    minNoticeDays: 7,
  },
  {
    code: LeaveTypeCode.UNPAID,
    name: 'Unpaid Leave',
    description: 'Time off without pay once other balances are used up.',
    isPaid: false,
    requiresBalance: false,
    allowHalfDay: true,
    entitlement: 0,
    accrual: AccrualMethod.ANNUAL_UPFRONT,
    carryForwardMax: 0,
    maxConsecutiveDays: 30,
    minNoticeDays: 3,
  },
];

export function leaveTypeId(code: string) {
  return asLeaveTypeId(`lt-${code.toLowerCase()}`);
}

export function leaveTypeRef(code: string): LeaveTypeRef {
  const def = LEAVE_TYPE_DEFS.find((d) => d.code === code);
  if (!def) throw new Error(`Unknown leave type ${code}`);
  return { id: leaveTypeId(code), code: def.code, name: def.name };
}

export function buildLeaveTypes(effectiveFrom: IsoDate): {
  leaveTypes: LeaveType[];
  leavePolicies: LeavePolicy[];
} {
  return {
    leaveTypes: LEAVE_TYPE_DEFS.map((d) => ({
      id: leaveTypeId(d.code),
      code: d.code,
      name: d.name,
      description: d.description,
      isPaid: d.isPaid,
      requiresBalance: d.requiresBalance,
      allowHalfDay: d.allowHalfDay,
      status: RecordStatus.ACTIVE,
      version: 1,
    })),
    leavePolicies: LEAVE_TYPE_DEFS.map((d) => ({
      id: asLeavePolicyId(`lp-${d.code.toLowerCase()}`),
      leaveType: leaveTypeRef(d.code),
      annualEntitlement: d.entitlement,
      accrualMethod: d.accrual,
      carryForwardMax: d.carryForwardMax,
      maxConsecutiveDays: d.maxConsecutiveDays,
      minNoticeDays: d.minNoticeDays,
      allowNegativeBalance: false,
      countHolidaysAndWeekends: false,
      effectiveFrom,
      // The EARNED policy was edited once (audit: LEAVE_POLICY_UPDATED).
      version: d.code === LeaveTypeCode.EARNED ? 2 : 1,
    })),
  };
}

// ---------------------------------------------------------------------------------------
// Balances and ledger
// ---------------------------------------------------------------------------------------

interface LedgerRow {
  tx: LeaveBalanceTransaction;
  order: number;
}

/** Round to the nearest half day. */
const toHalf = (n: number) => Math.round(n * 2) / 2;

class BalanceBook {
  readonly balances = new Map<string, LeaveBalance>();
  readonly ledger: LedgerRow[] = [];

  constructor(
    private readonly ctx: SeedContext,
    private readonly rng: Rng,
    private readonly employees: ReadonlyMap<EmployeeId, EmployeeRow>,
  ) {}

  private key(employeeId: EmployeeId, code: string, year: number): string {
    return `${employeeId}|${code}|${year}`;
  }

  /** The balance for an employee, type and leave year, granting the entitlement on first use. */
  get(employeeId: EmployeeId, code: string, year: number): LeaveBalance {
    const key = this.key(employeeId, code, year);
    const existing = this.balances.get(key);
    if (existing) return existing;
    const def = LEAVE_TYPE_DEFS.find((d) => d.code === code);
    const employee = this.employees.get(employeeId);
    if (!def || !employee) throw new Error(`Cannot open balance ${key}`);
    let balance: LeaveBalance = {
      id: asLeaveBalanceId(`lb-${shortId(employeeId)}-${code.toLowerCase()}-${year}`),
      employeeId,
      leaveType: leaveTypeRef(code),
      leaveYear: year,
      entitled: 0,
      carriedForward: 0,
      adjusted: 0,
      used: 0,
      pending: 0,
      available: 0,
      requiresBalance: def.requiresBalance,
      version: 1,
    };
    this.balances.set(key, balance);

    const yearStart = `${String(year).padStart(4, '0')}-01-01`;
    const joinedThisYear = yearOf(employee.dateOfJoining) === year;
    const grantOn = joinedThisYear ? employee.dateOfJoining : yearStart;
    if (def.entitlement > 0) {
      const months = joinedThisYear ? 12 - Number(employee.dateOfJoining.slice(5, 7)) + 1 : 12;
      const amount = toHalf((def.entitlement * months) / 12);
      if (amount > 0) {
        balance = this.apply(
          balance,
          grant(balance, amount, {
            note: joinedThisYear
              ? `Pro-rated entitlement for ${year}`
              : `Annual entitlement for ${year}`,
          }),
          null,
          this.ctx.clock.at(grantOn, 5),
        );
      }
    }
    if (def.carryForwardMax > 0 && !joinedThisYear && yearOf(employee.dateOfJoining) < year) {
      const carried = this.rng.int(0, def.carryForwardMax);
      if (carried > 0) {
        balance = this.apply(
          balance,
          carryForward(balance, carried, { note: `Carried forward from ${year - 1}` }),
          null,
          this.ctx.clock.at(grantOn, 6),
        );
      }
    }
    return balance;
  }

  apply(
    balance: LeaveBalance,
    change: BalanceChange<LeaveBalance>,
    actor: ActorRef | null,
    at: IsoInstant,
  ): LeaveBalance {
    if (change.entries.length === 0) return balance;
    const next = { ...change.balance, version: balance.version + 1 };
    this.balances.set(
      this.key(balance.employeeId, balance.leaveType.code, balance.leaveYear),
      next,
    );
    for (const entry of change.entries) {
      this.ledger.push({
        order: this.ledger.length,
        tx: {
          id: asLeaveTransactionId('pending'),
          leaveBalanceId: balance.id,
          leaveRequestId: entry.leaveRequestId,
          type: entry.type,
          amount: entry.amount,
          actor,
          note: entry.note,
          createdAt: at,
        },
      });
    }
    return next;
  }
}

// ---------------------------------------------------------------------------------------
// Request scripts
// ---------------------------------------------------------------------------------------

type SpecAction =
  | {
      kind: 'approve' | 'reject';
      at: IsoInstant;
      /** Force an admin to act (an override on a manager step). */
      byAdmin?: boolean;
      comment: string | null;
    }
  | { kind: 'cancel'; at: IsoInstant; on: IsoDate; reason: string };

interface RequestSpec {
  employeeId: EmployeeId;
  code: LeaveTypeCode;
  startDate: IsoDate;
  endDate: IsoDate;
  startSession: LeaveSession;
  endSession: LeaveSession;
  reason: string;
  submittedOn: IsoDate;
  submittedAt: IsoInstant;
  actions: SpecAction[];
  scripted: boolean;
}

export type LeaveEventKind = 'SUBMITTED' | 'STEP_APPROVED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

/** One thing that happened to a request (feeds notifications and the audit log). */
export interface LeaveEvent {
  kind: LeaveEventKind;
  requestId: LeaveRequestId;
  at: IsoInstant;
  actorUserId: UserId;
  override: boolean;
  comment: string | null;
  /** Step that was decided (approve / reject). */
  stepOrder: number | null;
}

const REASONS: Record<LeaveTypeCode, readonly string[]> = {
  CASUAL: [
    'Family function out of town.',
    'Moving to a new apartment.',
    'Personal errands at the bank and passport office.',
    'Parent-teacher meeting at school.',
    'Attending a friend’s wedding.',
    'Home repairs that need someone in.',
  ],
  SICK: [
    'Fever and a bad cold.',
    'Migraine; resting at home.',
    'Stomach bug.',
    'Doctor’s appointment and follow-up tests.',
    'Recovering from a minor procedure.',
  ],
  EARNED: [
    'Annual family vacation.',
    'Trip to visit relatives.',
    'Hiking trip booked months ago.',
    'Taking a long break to recharge.',
    'Attending a conference abroad, extending for a holiday.',
  ],
  UNPAID: [
    'Extended family matter; other balances are used up.',
    'Personal project time agreed with my manager.',
    'Helping a relative through a move.',
  ],
};

const REJECT_COMMENTS = [
  'Release week: can we move this by a week?',
  'Too many people are out on these dates. Please pick another week.',
  'Quarter-end close needs full coverage. Happy to approve the week after.',
  'Team coverage is too thin that day.',
];
const APPROVE_COMMENTS = ['Enjoy the break!', 'Approved. Please hand over open tickets.', null];
const CANCEL_REASONS = ['Plans changed.', 'Trip postponed.', 'No longer needed.'];

interface ScriptHelpers {
  ctx: SeedContext;
  rng: Rng;
  isWorkDay(date: IsoDate): boolean;
  /** `n` working days starting on or after `today + offset`. */
  forward(offset: number, n: number): { startDate: IsoDate; endDate: IsoDate };
  /** `n` working days ending on or before `today + offset`. */
  backward(offset: number, n: number): { startDate: IsoDate; endDate: IsoDate };
  /** Decision instants after a submission: `[day + gaps[0], …]`, never after yesterday. */
  decisions(submittedOn: IsoDate, gaps: readonly number[]): IsoInstant[];
}

function makeHelpers(
  ctx: SeedContext,
  rng: Rng,
  holidays: readonly Holiday[],
  weekend: CompanySettings['weekendDays'],
): ScriptHelpers {
  const holidaySet = new Set(holidays.map((h) => h.date));
  const isWorkDay = (d: IsoDate) => !holidaySet.has(d) && !isWeekendDay(d, weekend);
  const step = (d: IsoDate, dir: 1 | -1) => {
    let x = d;
    while (!isWorkDay(x)) x = addDays(x, dir);
    return x;
  };
  return {
    ctx,
    rng,
    isWorkDay,
    forward(offset, n) {
      const startDate = step(ctx.day(offset), 1);
      let endDate = startDate;
      for (let i = 1; i < n; i += 1) endDate = step(addDays(endDate, 1), 1);
      if (yearOf(endDate) !== yearOf(startDate)) endDate = `${String(yearOf(startDate))}-12-31`;
      return { startDate, endDate };
    },
    backward(offset, n) {
      const endDate = step(ctx.day(offset), -1);
      let startDate = endDate;
      for (let i = 1; i < n; i += 1) startDate = step(addDays(startDate, -1), -1);
      if (yearOf(endDate) !== yearOf(startDate)) {
        startDate = step(`${String(yearOf(endDate))}-01-01`, 1);
      }
      return { startDate, endDate };
    },
    decisions(submittedOn, gaps) {
      let date = submittedOn;
      return gaps.map((gap, i) => {
        date = addDays(date, gap);
        if (date > ctx.yesterday) date = ctx.yesterday < submittedOn ? submittedOn : ctx.yesterday;
        return ctx.clock.at(date, (11 + i * 2) * 60 + rng.int(0, 59));
      });
    },
  };
}

interface SpecDraft {
  who: string;
  code: LeaveTypeCode;
  span: { startDate: IsoDate; endDate: IsoDate };
  session?: LeaveSession;
  reason?: string;
  submittedOn: IsoDate;
  /** Local submission time, minutes after midnight. Default 09:xx. */
  submittedMinutes?: number;
  actions: (h: ScriptHelpers, submittedOn: IsoDate) => SpecAction[];
}

function toSpec(h: ScriptHelpers, d: SpecDraft, scripted: boolean): RequestSpec {
  const session = d.session ?? LeaveSession.FULL;
  return {
    employeeId: employeeIdFor(d.who),
    code: d.code,
    startDate: d.span.startDate,
    endDate: d.span.endDate,
    startSession: session,
    endSession: session,
    reason: d.reason ?? h.rng.pick(REASONS[d.code]),
    submittedOn: d.submittedOn,
    submittedAt: h.ctx.clock.at(d.submittedOn, d.submittedMinutes ?? 9 * 60 + h.rng.int(0, 59)),
    actions: d.actions(h, d.submittedOn),
    scripted,
  };
}

const approve = (at: IsoInstant, comment: string | null = null, byAdmin = false): SpecAction =>
  byAdmin ? { kind: 'approve', at, comment, byAdmin } : { kind: 'approve', at, comment };
const rejectAt = (at: IsoInstant, comment: string): SpecAction => ({
  kind: 'reject',
  at,
  comment,
});

/**
 * Hand-written requests that make the persona journeys work: Sam's queue, the admin queue,
 * upcoming approved team leave and Jordan's history.
 */
function scriptedDrafts(h: ScriptHelpers): SpecDraft[] {
  const { ctx } = h;
  const sickDay = h.backward(-30, 1);
  const meiSick = h.backward(-20, 2);
  const hanaSick = h.backward(-10, 1);
  return [
    // Pending at Sam's (manager) step.
    {
      who: 'jordan-lee',
      code: LeaveTypeCode.CASUAL,
      span: h.forward(9, 2),
      reason: 'Family visit out of town.',
      submittedOn: ctx.day(-1),
      actions: () => [],
    },
    {
      who: 'mei-tanaka',
      code: LeaveTypeCode.EARNED,
      span: h.forward(20, 5),
      reason: 'Annual family vacation; tickets booked.',
      submittedOn: ctx.day(-2),
      actions: () => [],
    },
    {
      who: 'diego-alvarez',
      code: LeaveTypeCode.CASUAL,
      span: h.forward(6, 1),
      reason: 'Moving to a new apartment.',
      submittedOn: ctx.day(-1),
      actions: () => [],
    },
    // Approved, upcoming team leave (next 14 days).
    {
      who: 'amara-nwosu',
      code: LeaveTypeCode.CASUAL,
      span: h.forward(3, 2),
      submittedOn: ctx.day(-9),
      actions: (x, on) => {
        const [a, b] = x.decisions(on, [1, 1]);
        return [approve(a ?? ''), approve(b ?? '', 'Enjoy!')];
      },
    },
    {
      who: 'lucas-ferreira',
      code: LeaveTypeCode.EARNED,
      span: h.forward(8, 4),
      submittedOn: ctx.day(-20),
      actions: (x, on) => {
        const [a, b] = x.decisions(on, [1, 1]);
        return [approve(a ?? '', 'Please hand over the on-call rota.'), approve(b ?? '')];
      },
    },
    // Pending at the admin step.
    {
      who: 'hana-kim',
      code: LeaveTypeCode.CASUAL,
      span: h.forward(15, 1),
      submittedOn: ctx.day(-3),
      actions: (x, on) => [approve(x.decisions(on, [1])[0] ?? '')],
    },
    {
      who: 'sam-patel',
      code: LeaveTypeCode.EARNED,
      span: h.forward(25, 5),
      reason: 'Taking a long break to recharge.',
      submittedOn: ctx.day(-4),
      actions: (x, on) => [approve(x.decisions(on, [1])[0] ?? '', 'Covered by Omar.')],
    },
    {
      who: 'kwame-mensah',
      code: LeaveTypeCode.CASUAL,
      span: h.forward(10, 2),
      submittedOn: ctx.day(-5),
      actions: (x, on) => [approve(x.decisions(on, [1])[0] ?? '')],
    },
    {
      // The CEO has no manager: step 1 is skipped and the request goes straight to admins.
      who: 'elena-vasquez',
      code: LeaveTypeCode.EARNED,
      span: h.forward(40, 5),
      reason: 'Trip to visit relatives.',
      submittedOn: ctx.day(-3),
      actions: () => [],
    },
    // Alex's own request waits for the CEO (manager step).
    {
      who: 'alex-morgan',
      code: LeaveTypeCode.CASUAL,
      span: h.forward(12, 1),
      reason: 'Parent-teacher meeting at school.',
      submittedOn: ctx.day(-2),
      actions: () => [],
    },
    // Jordan's history.
    {
      who: 'jordan-lee',
      code: LeaveTypeCode.SICK,
      span: sickDay,
      reason: 'Fever and a bad cold.',
      submittedOn: sickDay.startDate,
      submittedMinutes: 8 * 60 + 40,
      actions: (x, on) => {
        const [a, b] = x.decisions(on, [0, 1]);
        return [approve(a ?? '', 'Get well soon.'), approve(b ?? '')];
      },
    },
    {
      who: 'jordan-lee',
      code: LeaveTypeCode.EARNED,
      span: h.forward(30, 3),
      reason: 'Hiking trip with friends.',
      submittedOn: ctx.day(-6),
      actions: (x, on) => [
        rejectAt(
          x.decisions(on, [1])[0] ?? '',
          'Release freeze that week. Could you move it a week later?',
        ),
      ],
    },
    {
      who: 'jordan-lee',
      code: LeaveTypeCode.CASUAL,
      span: h.backward(-45, 1),
      reason: 'Personal errands.',
      submittedOn: ctx.day(-52),
      actions: (x) => [
        {
          kind: 'cancel',
          at: x.ctx.clock.at(x.ctx.day(-50), 18 * 60),
          on: x.ctx.day(-50),
          reason: 'Plans changed.',
        },
      ],
    },
    // Other team history.
    {
      who: 'mei-tanaka',
      code: LeaveTypeCode.SICK,
      span: meiSick,
      submittedOn: meiSick.startDate,
      submittedMinutes: 8 * 60 + 15,
      actions: (x, on) => {
        const [a, b] = x.decisions(on, [0, 1]);
        return [approve(a ?? ''), approve(b ?? '')];
      },
    },
    {
      who: 'diego-alvarez',
      code: LeaveTypeCode.UNPAID,
      span: h.backward(-40, 2),
      reason: 'Extended family matter; other balances are used up.',
      submittedOn: ctx.day(-50),
      actions: (x, on) => {
        const [a, b] = x.decisions(on, [1, 1]);
        return [approve(a ?? ''), approve(b ?? '')];
      },
    },
    {
      // Approved, then cancelled before it starts: RESTORE in the ledger.
      who: 'amara-nwosu',
      code: LeaveTypeCode.EARNED,
      span: h.forward(35, 3),
      submittedOn: ctx.day(-25),
      actions: (x, on) => {
        const [a, b] = x.decisions(on, [1, 1]);
        const cancelOn = ctx.day(-3);
        return [
          approve(a ?? ''),
          approve(b ?? ''),
          {
            kind: 'cancel',
            at: ctx.clock.at(cancelOn, 16 * 60 + 10),
            on: cancelOn,
            reason: 'Trip postponed.',
          },
        ];
      },
    },
    {
      // Approved by the manager, rejected at the admin step.
      who: 'lucas-ferreira',
      code: LeaveTypeCode.CASUAL,
      span: h.backward(-15, 1),
      submittedOn: ctx.day(-18),
      actions: (x, on) => {
        const [a, b] = x.decisions(on, [1, 1]);
        return [approve(a ?? ''), rejectAt(b ?? '', 'Team coverage is too thin that day.')];
      },
    },
    {
      // An admin approves on Sam's behalf (override), then a second admin finalises.
      who: 'hana-kim',
      code: LeaveTypeCode.SICK,
      span: hanaSick,
      submittedOn: hanaSick.startDate,
      submittedMinutes: 8 * 60 + 5,
      actions: (x, on) => {
        const [a, b] = x.decisions(on, [0, 0]);
        return [approve(a ?? '', 'Approving while Sam is travelling.', true), approve(b ?? '')];
      },
    },
    {
      who: 'sam-patel',
      code: LeaveTypeCode.CASUAL,
      span: h.backward(-25, 1),
      submittedOn: ctx.day(-29),
      actions: (x, on) => {
        const [a, b] = x.decisions(on, [1, 1]);
        return [approve(a ?? ''), approve(b ?? '')];
      },
    },
    {
      who: 'taylor-brooks',
      code: LeaveTypeCode.EARNED,
      span: h.backward(-60, 3),
      submittedOn: ctx.day(-75),
      actions: (x, on) => {
        const [a, b] = x.decisions(on, [1, 1]);
        return [approve(a ?? ''), approve(b ?? '')];
      },
    },
  ];
}

/** Roster keys with hand-written requests; random requests skip them. */
const SCRIPTED_KEYS = new Set([
  'jordan-lee',
  'mei-tanaka',
  'diego-alvarez',
  'amara-nwosu',
  'lucas-ferreira',
  'hana-kim',
  'sam-patel',
  'kwame-mensah',
  'elena-vasquez',
  'alex-morgan',
  'taylor-brooks',
  'ravi-iyer',
]);

const RANDOM_REQUESTS = 42;

function randomDrafts(h: ScriptHelpers, pool: readonly EmployeeRow[]): SpecDraft[] {
  const { ctx, rng } = h;
  const drafts: SpecDraft[] = [];
  if (pool.length === 0) return drafts;
  for (let i = 0; i < RANDOM_REQUESTS; i += 1) {
    const emp = rng.pick(pool);
    const who = shortId(emp.id);
    const code = weighted(rng, [
      [LeaveTypeCode.CASUAL, 4],
      [LeaveTypeCode.SICK, 2.5],
      [LeaveTypeCode.EARNED, 3],
      [LeaveTypeCode.UNPAID, 0.6],
    ] as const);
    const def = LEAVE_TYPE_DEFS.find((d) => d.code === code);
    if (!def) continue;
    const n =
      code === LeaveTypeCode.EARNED
        ? rng.int(2, 5)
        : code === LeaveTypeCode.UNPAID
          ? rng.int(1, 3)
          : rng.int(1, 2);
    const future = code !== LeaveTypeCode.SICK && rng.chance(0.34);

    if (!future) {
      const span = h.backward(-rng.int(2, 85), n);
      const submittedOn =
        code === LeaveTypeCode.SICK
          ? span.startDate
          : addDays(span.startDate, -(def.minNoticeDays + rng.int(2, 12)));
      if (submittedOn < emp.dateOfJoining || span.startDate < emp.dateOfJoining) continue;
      const outcome = weighted(rng, [
        ['APPROVED', 78],
        ['REJECTED', 10],
        ['CANCELLED', 12],
      ] as const);
      drafts.push({
        who,
        code,
        span,
        submittedOn,
        ...(code === LeaveTypeCode.SICK ? { submittedMinutes: 8 * 60 + rng.int(0, 50) } : {}),
        actions: (x, on) => {
          const [a, b] = x.decisions(on, code === LeaveTypeCode.SICK ? [0, 1] : [1, 1]);
          if (outcome === 'APPROVED') {
            return [approve(a ?? '', rng.pick(APPROVE_COMMENTS)), approve(b ?? '')];
          }
          if (outcome === 'REJECTED') {
            return rng.chance(0.6)
              ? [rejectAt(a ?? '', rng.pick(REJECT_COMMENTS))]
              : [approve(a ?? ''), rejectAt(b ?? '', rng.pick(REJECT_COMMENTS))];
          }
          const cancelOn = addDays(on, 1);
          return [
            {
              kind: 'cancel',
              at: x.ctx.clock.at(cancelOn, 17 * 60 + rng.int(0, 50)),
              on: cancelOn,
              reason: rng.pick(CANCEL_REASONS),
            },
          ];
        },
      });
    } else {
      const half = code === LeaveTypeCode.CASUAL && n === 1 && rng.chance(0.25);
      const span = h.forward(rng.int(Math.max(2, def.minNoticeDays + 1), 45), n);
      const submittedOn = ctx.day(-rng.int(1, 12));
      const outcome = weighted(rng, [
        ['PENDING_MANAGER', 35],
        ['PENDING_ADMIN', 20],
        ['APPROVED', 30],
        ['REJECTED', 8],
        ['CANCELLED', 7],
      ] as const);
      drafts.push({
        who,
        code,
        span,
        ...(half ? { session: rng.pick([LeaveSession.FIRST_HALF, LeaveSession.SECOND_HALF]) } : {}),
        submittedOn,
        actions: (x, on) => {
          const [a, b] = x.decisions(on, [1, 1]);
          switch (outcome) {
            case 'PENDING_MANAGER':
              return [];
            case 'PENDING_ADMIN':
              return [approve(a ?? '')];
            case 'APPROVED':
              return [approve(a ?? '', rng.pick(APPROVE_COMMENTS)), approve(b ?? '')];
            case 'REJECTED':
              return [rejectAt(a ?? '', rng.pick(REJECT_COMMENTS))];
            case 'CANCELLED': {
              return [
                {
                  kind: 'cancel',
                  at: x.ctx.clock.at(ctx.yesterday, 18 * 60 + rng.int(0, 50)),
                  on: ctx.yesterday,
                  reason: rng.pick(CANCEL_REASONS),
                },
              ];
            }
          }
        },
      });
    }
  }
  return drafts;
}

// ---------------------------------------------------------------------------------------
// Replay
// ---------------------------------------------------------------------------------------

interface RequestState {
  spec: RequestSpec;
  tmpId: LeaveRequestId;
  workflow: LeaveWorkflow;
  days: number;
  balanceKey: { employeeId: EmployeeId; code: string; year: number };
  transitions: number;
  updatedAt: IsoInstant;
  decidedAt: IsoInstant | null;
  cancelledAt: IsoInstant | null;
  cancellationReason: string | null;
  adminOrder: UserId[];
}

export interface BuildLeaveInput {
  employees: readonly EmployeeRow[];
  users: readonly User[];
  holidays: readonly Holiday[];
  settings: CompanySettings;
  leavePolicies: readonly LeavePolicy[];
  leaveTypes: readonly LeaveType[];
}

export interface BuiltLeave {
  leaveBalances: LeaveBalance[];
  leaveLedger: LeaveBalanceTransaction[];
  leaveRequests: LeaveRequest[];
  events: LeaveEvent[];
}

export function buildLeave(ctx: SeedContext, input: BuildLeaveInput): BuiltLeave {
  const rng = ctx.rng('leave');
  const employeesById = new Map(input.employees.map((e) => [e.id, e]));
  const usersById = new Map(input.users.map((u) => [u.id, u]));
  const book = new BalanceBook(ctx, ctx.rng('leave:balances'), employeesById);
  const policy: ApprovalPolicySnapshot = { steps: input.settings.approvalPolicy.steps };
  const typeByCode = new Map(input.leaveTypes.map((t) => [t.code, t]));
  const policyByCode = new Map(input.leavePolicies.map((p) => [p.leaveType.code, p]));
  const admins = input.users
    .filter((u) => u.roles.includes('ADMIN') && u.status === UserStatus.ACTIVE)
    .map((u) => u.id);

  // Current-year balances for everyone still employed.
  for (const e of input.employees) {
    if (!isCurrentEmployee(e)) continue;
    for (const def of LEAVE_TYPE_DEFS) book.get(e.id, def.code, ctx.year);
  }

  const helpers = makeHelpers(ctx, rng, input.holidays, input.settings.weekendDays);
  const pool = input.employees.filter(
    (e) => e.employmentStatus === EmploymentStatus.ACTIVE && !SCRIPTED_KEYS.has(shortId(e.id)),
  );
  const specs = [
    ...scriptedDrafts(helpers).map((d) => toSpec(helpers, d, true)),
    ...randomDrafts(helpers, pool).map((d) => toSpec(helpers, d, false)),
  ];

  const actorFor = (userId: UserId): WorkflowActor => ({
    userId,
    roles: usersById.get(userId)?.roles ?? [],
  });
  const actorRefFor = (userId: UserId | null): ActorRef | null => {
    const u = userId ? usersById.get(userId) : undefined;
    return u ? actorRef(u) : null;
  };
  const managerOf = (e: EmployeeRow): WorkflowManager | null => {
    const m = e.manager ? employeesById.get(e.manager.id) : undefined;
    if (!m) return null;
    const user = m.userId ? usersById.get(m.userId) : undefined;
    return {
      employeeId: m.id,
      userId: user?.id ?? null,
      active: isCurrentEmployee(m) && user?.status === UserStatus.ACTIVE,
    };
  };

  const states: (RequestState | null)[] = specs.map(() => null);
  const byEmployee = new Map<EmployeeId, RequestState[]>();
  const tmpEvents: (Omit<LeaveEvent, 'requestId'> & { index: number })[] = [];

  interface QueueItem {
    at: IsoInstant;
    index: number;
    action: number;
  }
  const queue: QueueItem[] = specs.flatMap((s, index) => [
    { at: s.submittedAt, index, action: -1 },
    ...s.actions.map((a, action) => ({ at: a.at, index, action })),
  ]);
  queue.sort((a, b) =>
    a.at !== b.at
      ? a.at < b.at
        ? -1
        : 1
      : a.index !== b.index
        ? a.index - b.index
        : a.action - b.action,
  );

  const balanceOptions = (state: RequestState) => {
    const type = typeByCode.get(state.spec.code);
    return {
      requiresBalance: type?.requiresBalance ?? true,
      allowNegative: policyByCode.get(state.spec.code)?.allowNegativeBalance ?? false,
      leaveRequestId: state.tmpId,
    };
  };
  const applyBalance = (
    state: RequestState,
    op: typeof reserve,
    actor: ActorRef | null,
    at: IsoInstant,
    note: string | null,
  ) => {
    const { employeeId, code, year } = state.balanceKey;
    const balance = book.get(employeeId, code, year);
    book.apply(balance, op(balance, state.days, { ...balanceOptions(state), note }), actor, at);
  };

  for (const item of queue) {
    const spec = specs[item.index];
    if (!spec) continue;
    if (item.action === -1) {
      const employee = employeesById.get(spec.employeeId);
      const applicant = employee?.userId ? usersById.get(employee.userId) : undefined;
      const type = typeByCode.get(spec.code);
      const leavePolicy = policyByCode.get(spec.code);
      if (!employee || !applicant || !type || !leavePolicy) continue;
      const span = {
        startDate: spec.startDate,
        endDate: spec.endDate,
        startSession: spec.startSession,
        endSession: spec.endSession,
      };
      const count = countLeaveDays({
        ...span,
        weekendDays: input.settings.weekendDays,
        holidays: input.holidays,
        countHolidaysAndWeekends: leavePolicy.countHolidaysAndWeekends,
      });
      const year = leaveYearOf(spec.startDate, input.settings.leaveYearStartMonth);
      if (leaveYearOf(spec.endDate, input.settings.leaveYearStartMonth) !== year) continue;
      const mine = byEmployee.get(employee.id) ?? [];
      const existing = mine.map((s) => ({ ...s.spec, id: s.tmpId, status: s.workflow.status }));
      const balance = book.get(employee.id, spec.code, year);
      const assessment = assessLeaveApplication({
        span,
        count,
        leaveType: type,
        policy: leavePolicy,
        balance,
        today: spec.submittedOn,
        overlapping: findOverlappingLeave(span, existing) !== null,
      });
      if (!assessment.canSubmit) continue;

      const state: RequestState = {
        spec,
        tmpId: asLeaveRequestId(`tmp-${item.index}`),
        workflow: submit(
          policy,
          { userId: applicant.id, employeeId: employee.id },
          managerOf(employee),
        ),
        days: count.days,
        balanceKey: { employeeId: employee.id, code: spec.code, year },
        transitions: 0,
        updatedAt: spec.submittedAt,
        decidedAt: null,
        cancelledAt: null,
        cancellationReason: null,
        adminOrder: rng.shuffle(admins),
      };
      applyBalance(state, reserve, actorRef(applicant), spec.submittedAt, null);
      states[item.index] = state;
      byEmployee.set(employee.id, [...mine, state]);
      tmpEvents.push({
        kind: 'SUBMITTED',
        index: item.index,
        at: spec.submittedAt,
        actorUserId: applicant.id,
        override: false,
        comment: null,
        stepOrder: null,
      });
      continue;
    }

    const state = states[item.index];
    const action = spec.actions[item.action];
    if (!state || !action) continue;

    if (action.kind === 'cancel') {
      if (
        state.workflow.status !== LeaveStatus.PENDING &&
        state.workflow.status !== LeaveStatus.APPROVED
      )
        continue;
      const actor = actorFor(state.workflow.applicantUserId);
      const t = cancel(state.workflow, actor, {
        at: action.at,
        today: action.on,
        startDate: spec.startDate,
      });
      const op = t.balanceAction === 'RESTORE' ? restore : release;
      applyBalance(state, op, actorRefFor(actor.userId), action.at, action.reason);
      state.workflow = t.workflow;
      state.cancelledAt = action.at;
      state.cancellationReason = action.reason;
      state.transitions += 1;
      state.updatedAt = action.at;
      tmpEvents.push({
        kind: 'CANCELLED',
        index: item.index,
        at: action.at,
        actorUserId: actor.userId,
        override: t.override,
        comment: action.reason,
        stepOrder: null,
      });
      continue;
    }

    const step = currentPendingStep(state.workflow);
    if (!step) continue;
    let actor: WorkflowActor | null = null;
    if (
      !action.byAdmin &&
      step.approverType === ApproverType.REPORTING_MANAGER &&
      step.assignedApproverId
    ) {
      actor = actorFor(step.assignedApproverId);
    } else {
      for (const id of state.adminOrder) {
        const candidate = actorFor(id);
        if (approvalRight(state.workflow, candidate).allowed) {
          actor = candidate;
          break;
        }
      }
    }
    if (!actor || !approvalRight(state.workflow, actor).allowed) continue;

    const t =
      action.kind === 'approve'
        ? approveStep(state.workflow, actor, { comment: action.comment, at: action.at })
        : reject(state.workflow, actor, { comment: action.comment, at: action.at });
    if (t.balanceAction === 'DEDUCT') {
      applyBalance(state, deduct, actorRefFor(actor.userId), action.at, null);
    } else if (t.balanceAction === 'RELEASE') {
      applyBalance(state, release, actorRefFor(actor.userId), action.at, action.comment);
    }
    state.workflow = t.workflow;
    state.transitions += 1;
    state.updatedAt = action.at;
    if (t.event === 'APPROVED' || t.event === 'REJECTED') state.decidedAt = action.at;
    tmpEvents.push({
      kind: t.event,
      index: item.index,
      at: action.at,
      actorUserId: actor.userId,
      override: t.override,
      comment: t.workflow.steps.find((s) => s.stepOrder === t.stepOrder)?.comment ?? null,
      stepOrder: t.stepOrder,
    });
  }

  // Final ids follow submission order.
  const kept = states
    .map((s, index) => ({ s, index }))
    .filter((x): x is { s: RequestState; index: number } => x.s !== null)
    .sort((a, b) =>
      a.s.spec.submittedAt !== b.s.spec.submittedAt
        ? a.s.spec.submittedAt < b.s.spec.submittedAt
          ? -1
          : 1
        : a.index - b.index,
    );
  const idByTmp = new Map<string, LeaveRequestId>();
  const idByIndex = new Map<number, LeaveRequestId>();
  kept.forEach(({ s, index }, i) => {
    const id = asLeaveRequestId(seq('lr', i + 1, 4));
    idByTmp.set(s.tmpId, id);
    idByIndex.set(index, id);
  });

  const leaveRequests: LeaveRequest[] = kept.map(({ s }) => {
    const id = idByTmp.get(s.tmpId) ?? s.tmpId;
    const employee = employeesById.get(s.spec.employeeId);
    if (!employee) throw new Error('unreachable');
    const approvalSteps: ApprovalStep[] = s.workflow.steps.map((step) => ({
      id: asApprovalStepId(`${id}-s${step.stepOrder}`),
      stepOrder: step.stepOrder,
      approverType: step.approverType,
      assignedApprover: actorRefFor(step.assignedApproverId),
      status: step.status,
      actedBy: actorRefFor(step.actedBy),
      actedAt: step.actedAt,
      comment: step.comment,
      override: step.override,
    }));
    return {
      id,
      employee: employeeRef(employee),
      leaveType: leaveTypeRef(s.spec.code),
      startDate: s.spec.startDate,
      endDate: s.spec.endDate,
      startSession: s.spec.startSession,
      endSession: s.spec.endSession,
      totalDays: s.days,
      reason: s.spec.reason,
      status: s.workflow.status,
      currentStep: s.workflow.currentStep,
      approvalSteps,
      submittedAt: s.spec.submittedAt,
      decidedAt: s.decidedAt,
      cancelledAt: s.cancelledAt,
      cancellationReason: s.cancellationReason,
      version: 1 + s.transitions,
      createdAt: s.spec.submittedAt,
      updatedAt: s.updatedAt,
    };
  });

  const ledgerRows = [...book.ledger].sort((a, b) =>
    a.tx.createdAt !== b.tx.createdAt
      ? a.tx.createdAt < b.tx.createdAt
        ? -1
        : 1
      : a.order - b.order,
  );
  const leaveLedger = ledgerRows.map(({ tx }, i) => ({
    ...tx,
    id: asLeaveTransactionId(seq('ltx', i + 1, 5)),
    leaveRequestId: tx.leaveRequestId ? (idByTmp.get(tx.leaveRequestId) ?? null) : null,
  }));

  const leaveBalances = [...book.balances.values()].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );

  const events: LeaveEvent[] = tmpEvents
    .filter((e) => idByIndex.has(e.index))
    .map(({ index, ...e }) => ({ ...e, requestId: idByIndex.get(index) ?? asLeaveRequestId('') }))
    .sort((a, b) => (a.at !== b.at ? (a.at < b.at ? -1 : 1) : 0));

  return { leaveBalances, leaveLedger, leaveRequests, events };
}
