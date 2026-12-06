/**
 * In-app notifications derived from what happened in the dataset (leave and correction
 * events, missing check-outs, holidays, new joiners), capped per user, with a read/unread
 * mix. Personas get a few extra items so each has ~15.
 */
import {
  ApprovalStepStatus,
  ApproverType,
  AuditEntityType,
  NotificationType,
  UserStatus,
  asNotificationId,
} from '@hrms/domain';
import type {
  AttendanceRecord,
  EmployeeId,
  Holiday,
  IsoDate,
  IsoInstant,
  LeaveRequest,
  NotificationLink,
  User,
  UserId,
} from '@hrms/domain';
import { addDays, addMinutes, diffDays, minutesBetween } from '@hrms/shared-utils';
import type { EmployeeRow, NotificationRow } from '../dataset';
import { DEMO_PERSONAS } from '../personas';
import type { SeedContext } from './context';
import type { CorrectionEvent } from './corrections';
import type { LeaveEvent } from './leave';
import { seq } from './refs';

/** Most notifications kept per user (newest first). */
export const NOTIFICATIONS_PER_USER = 18;
/** Personas get fillers until they have at least this many. */
export const MIN_PERSONA_NOTIFICATIONS = 15;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `2026-12-14` → `Dec 14` (deterministic; no locale lookups). */
export function shortDate(date: IsoDate): string {
  return `${MONTHS[Number(date.slice(5, 7)) - 1] ?? ''} ${Number(date.slice(8, 10))}`;
}

function dateRange(r: Pick<LeaveRequest, 'startDate' | 'endDate'>): string {
  return r.startDate === r.endDate
    ? shortDate(r.startDate)
    : `${shortDate(r.startDate)} – ${shortDate(r.endDate)}`;
}

function days(n: number): string {
  return `${n} day${n === 1 ? '' : 's'}`;
}

interface Draft {
  recipient: UserId;
  type: NotificationType;
  title: string;
  body: string;
  link: NotificationLink | null;
  createdAt: IsoInstant;
}

export interface BuildNotificationsInput {
  employees: readonly EmployeeRow[];
  users: readonly User[];
  holidays: readonly Holiday[];
  leaveRequests: readonly LeaveRequest[];
  leaveEvents: readonly LeaveEvent[];
  correctionEvents: readonly CorrectionEvent[];
  attendance: readonly AttendanceRecord[];
}

export function buildNotifications(
  ctx: SeedContext,
  input: BuildNotificationsInput,
): NotificationRow[] {
  const rng = ctx.rng('notifications');
  const usersById = new Map(input.users.map((u) => [u.id, u]));
  const employeesById = new Map(input.employees.map((e) => [e.id, e]));
  const requestsById = new Map(input.leaveRequests.map((r) => [r.id, r]));
  const activeUsers = input.users.filter((u) => u.status === UserStatus.ACTIVE);
  const admins = activeUsers.filter((u) => u.roles.includes('ADMIN')).map((u) => u.id);
  const userOf = (employeeId: EmployeeId): UserId | null =>
    employeesById.get(employeeId)?.userId ?? null;
  const nameOf = (userId: UserId) => usersById.get(userId)?.displayName ?? 'Someone';

  const drafts: Draft[] = [];
  const push = (d: Omit<Draft, 'createdAt'> & { at: IsoInstant }) => {
    const user = usersById.get(d.recipient);
    if (user?.status !== UserStatus.ACTIVE) return;
    const { at, ...rest } = d;
    drafts.push({ ...rest, createdAt: addMinutes(at, 1) });
  };

  // Leave.
  for (const ev of input.leaveEvents) {
    const r = requestsById.get(ev.requestId);
    if (!r) continue;
    const applicant = userOf(r.employee.id);
    if (!applicant) continue;
    const link: NotificationLink = { entityType: AuditEntityType.LEAVE_REQUEST, entityId: r.id };
    const what = `${r.leaveType.name} · ${dateRange(r)} (${days(r.totalDays)})`;
    const notifyAdmins = (exclude: readonly UserId[]) => {
      for (const admin of admins) {
        if (exclude.includes(admin)) continue;
        push({
          recipient: admin,
          type: NotificationType.LEAVE_APPROVAL_REQUIRED,
          title: `${r.employee.fullName} needs final approval`,
          body: `${what} is waiting at the admin step.`,
          link,
          at: ev.at,
        });
      }
    };
    switch (ev.kind) {
      case 'SUBMITTED': {
        push({
          recipient: applicant,
          type: NotificationType.LEAVE_SUBMITTED,
          title: 'Leave request submitted',
          body: `Your ${what} is waiting for approval.`,
          link,
          at: ev.at,
        });
        const first = r.approvalSteps.find((s) => s.status !== ApprovalStepStatus.SKIPPED);
        if (first?.approverType === ApproverType.REPORTING_MANAGER && first.assignedApprover) {
          push({
            recipient: first.assignedApprover.userId,
            type: NotificationType.LEAVE_APPROVAL_REQUIRED,
            title: `${r.employee.fullName} requested leave`,
            body: `${what}. Reason: ${r.reason}`,
            link,
            at: ev.at,
          });
        } else {
          notifyAdmins([applicant]);
        }
        break;
      }
      case 'STEP_APPROVED':
        push({
          recipient: applicant,
          type: NotificationType.LEAVE_STEP_APPROVED,
          title: 'Manager approved your leave',
          body: `${nameOf(ev.actorUserId)} approved your ${what}. It now needs final approval.`,
          link,
          at: ev.at,
        });
        notifyAdmins([applicant, ev.actorUserId]);
        break;
      case 'APPROVED':
        push({
          recipient: applicant,
          type: NotificationType.LEAVE_APPROVED,
          title: 'Leave approved',
          body: `Your ${what} was approved by ${nameOf(ev.actorUserId)}.`,
          link,
          at: ev.at,
        });
        break;
      case 'REJECTED':
        push({
          recipient: applicant,
          type: NotificationType.LEAVE_REJECTED,
          title: 'Leave rejected',
          body: `${nameOf(ev.actorUserId)} rejected your ${what}: “${ev.comment ?? ''}”`,
          link,
          at: ev.at,
        });
        break;
      case 'CANCELLED': {
        const manager = r.approvalSteps.find(
          (s) => s.approverType === ApproverType.REPORTING_MANAGER && s.assignedApprover,
        )?.assignedApprover;
        if (manager && manager.userId !== ev.actorUserId) {
          push({
            recipient: manager.userId,
            type: NotificationType.LEAVE_CANCELLED,
            title: `${r.employee.fullName} cancelled leave`,
            body: `${what} was cancelled.`,
            link,
            at: ev.at,
          });
        }
        break;
      }
    }
  }

  // Corrections.
  for (const ev of input.correctionEvents) {
    const employee = employeesById.get(ev.employeeId);
    const link: NotificationLink = {
      entityType: AuditEntityType.CORRECTION_REQUEST,
      entityId: ev.correctionId,
    };
    if (ev.kind === 'SUBMITTED' && ev.reviewerUserId && employee) {
      push({
        recipient: ev.reviewerUserId,
        type: NotificationType.CORRECTION_SUBMITTED,
        title: `${employee.fullName} asked for an attendance correction`,
        body: 'Review the requested check-in and check-out times.',
        link,
        at: ev.at,
      });
    } else if ((ev.kind === 'APPROVED' || ev.kind === 'REJECTED') && employee?.userId) {
      push({
        recipient: employee.userId,
        type:
          ev.kind === 'APPROVED'
            ? NotificationType.CORRECTION_APPROVED
            : NotificationType.CORRECTION_REJECTED,
        title: ev.kind === 'APPROVED' ? 'Correction approved' : 'Correction rejected',
        body: `${nameOf(ev.actorUserId)} ${ev.kind === 'APPROVED' ? 'approved' : 'rejected'} your attendance correction.`,
        link,
        at: ev.at,
      });
    }
  }

  // Missing check-outs in the last 30 days (attendance reminders).
  for (const rec of input.attendance) {
    if (!rec.missingCheckout || diffDays(ctx.today, rec.workDate) > 30) continue;
    const userId = userOf(rec.employeeId);
    if (!userId) continue;
    push({
      recipient: userId,
      type: NotificationType.MISSING_CHECKOUT,
      title: 'You did not check out',
      body: `There is no check-out for ${shortDate(rec.workDate)}. Request a correction if needed.`,
      link: { entityType: AuditEntityType.ATTENDANCE_RECORD, entityId: rec.id },
      at: ctx.clock.at(rec.workDate, 23 * 60 + 30),
    });
  }

  // The next holiday, announced a week before (or a week ago, whichever is earlier).
  const upcoming = input.holidays.filter((h) => h.date > ctx.today);
  const announce = (h: Holiday, recipients: readonly UserId[], at: IsoInstant) => {
    for (const recipient of recipients) {
      push({
        recipient,
        type: NotificationType.HOLIDAY_ANNOUNCED,
        title: `Upcoming holiday: ${h.name}`,
        body: `${shortDate(h.date)} is a ${h.type === 'OPTIONAL' ? 'optional' : 'company'} holiday.`,
        link: { entityType: AuditEntityType.HOLIDAY, entityId: h.id },
        at,
      });
    }
  };
  const next = upcoming[0];
  if (next) {
    const weekBefore = addDays(next.date, -7);
    const on = weekBefore <= ctx.yesterday ? weekBefore : ctx.day(-7);
    announce(
      next,
      activeUsers.map((u) => u.id),
      ctx.clock.at(on, 9 * 60),
    );
  }

  // New joiners.
  for (const e of input.employees) {
    const ago = diffDays(ctx.today, e.dateOfJoining);
    if (ago < 0 || ago > 30) continue;
    const managerUser = e.manager ? userOf(e.manager.id) : null;
    const recipients = new Set<UserId>([...admins, ...(managerUser ? [managerUser] : [])]);
    for (const recipient of recipients) {
      if (recipient === e.userId) continue;
      push({
        recipient,
        type: NotificationType.EMPLOYEE_ONBOARDED,
        title: `${e.fullName} joined ${e.department?.name ?? 'the team'}`,
        body: `${e.fullName} starts as ${e.designation?.title ?? 'a new team member'}.`,
        link: { entityType: AuditEntityType.EMPLOYEE, entityId: e.id },
        at: ctx.clock.at(e.dateOfJoining, 9 * 60),
      });
    }
  }

  // Keep the newest per user.
  const byUser = new Map<UserId, Draft[]>();
  for (const d of drafts) byUser.set(d.recipient, [...(byUser.get(d.recipient) ?? []), d]);
  const newestFirst = (a: Draft, b: Draft) =>
    a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;

  // Persona fillers: welcome, profile tip, later holidays.
  for (const p of DEMO_PERSONAS) {
    const list = byUser.get(p.userId) ?? [];
    const fillers: Draft[] = [
      {
        recipient: p.userId,
        type: NotificationType.SYSTEM,
        title: 'Welcome to Lumen Works',
        body: 'This is a demo workspace. Data resets whenever you choose “Reset demo data”.',
        link: null,
        createdAt: ctx.clock.at(ctx.day(-28), 9 * 60),
      },
      {
        recipient: p.userId,
        type: NotificationType.PROFILE_UPDATED,
        title: 'Profile updated',
        body: 'Your emergency contact was updated.',
        link: { entityType: AuditEntityType.EMPLOYEE, entityId: p.employeeId },
        createdAt: ctx.clock.at(ctx.day(-21), 12 * 60 + 30),
      },
      {
        recipient: p.userId,
        type: NotificationType.SYSTEM,
        title: 'Reminder: check in when you start work',
        body: 'Check in from the dashboard or the mobile app so your day is recorded.',
        link: null,
        createdAt: ctx.clock.at(ctx.day(-2), 8 * 60),
      },
      ...input.holidays
        .filter((h) => h.date < ctx.today && diffDays(ctx.today, h.date) <= 90)
        .map((h) => ({
          recipient: p.userId,
          type: NotificationType.HOLIDAY_ANNOUNCED,
          title: `Upcoming holiday: ${h.name}`,
          body: `${shortDate(h.date)} is a company holiday.`,
          link: { entityType: AuditEntityType.HOLIDAY, entityId: h.id },
          createdAt: ctx.clock.at(addDays(h.date, -7), 9 * 60),
        })),
    ];
    for (const f of fillers) {
      if (list.length >= MIN_PERSONA_NOTIFICATIONS) break;
      list.push(f);
    }
    byUser.set(p.userId, list);
  }

  const personaIds = new Set<string>(DEMO_PERSONAS.map((p) => p.userId));
  const kept: Draft[] = [];
  for (const [userId, list] of byUser) {
    const sorted = [...list].sort(newestFirst).slice(0, NOTIFICATIONS_PER_USER);
    if (personaIds.has(userId) || sorted.length > 0) kept.push(...sorted);
  }

  kept.sort((a, b) =>
    a.createdAt !== b.createdAt
      ? a.createdAt < b.createdAt
        ? -1
        : 1
      : a.recipient < b.recipient
        ? -1
        : a.recipient > b.recipient
          ? 1
          : 0,
  );

  // Read state: older than three days → usually read; each persona keeps its newest 3 unread.
  const unreadNewest = new Map<UserId, number>();
  const rows = kept.map((d, i) => {
    const ageMinutes = minutesBetween(d.createdAt, ctx.now);
    let readAt: IsoInstant | null = null;
    if (ageMinutes > 3 * 24 * 60 && rng.chance(0.85)) {
      readAt = addMinutes(d.createdAt, Math.min(rng.int(10, 600), ageMinutes - 1));
    }
    return {
      id: asNotificationId(seq('ntf', i + 1, 4)),
      recipientUserId: d.recipient,
      type: d.type,
      title: d.title,
      body: d.body,
      link: d.link,
      readAt,
      createdAt: d.createdAt,
    };
  });
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const row = rows[i];
    if (!row || !personaIds.has(row.recipientUserId)) continue;
    const n = unreadNewest.get(row.recipientUserId) ?? 0;
    if (n < 3) {
      row.readAt = null;
      unreadNewest.set(row.recipientUserId, n + 1);
    }
  }
  return rows;
}
