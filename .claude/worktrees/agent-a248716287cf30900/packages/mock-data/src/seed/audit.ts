/**
 * ~200 audit entries: employee lifecycle, settings and policy changes, holidays, schedule
 * assignments, every leave decision and correction, and recent persona sign-ins.
 */
import {
  ActorType,
  AuditAction,
  AuditEntityType,
  Channel,
  EmploymentStatus,
  asAuditLogId,
} from '@hrms/domain';
import type {
  ActorRef,
  AuditChange,
  AuditLog,
  CorrectionRequest,
  Holiday,
  IsoInstant,
  LeaveRequest,
  User,
  UserId,
} from '@hrms/domain';
import { addMinutes } from '@hrms/shared-utils';
import type { EmployeeRow } from '../dataset';
import { ADMIN_PERSONA, DEMO_ORGANIZATION_ID, DEMO_PERSONAS, STAFF_PERSONA } from '../personas';
import { hex } from '../random';
import type { SeedContext } from './context';
import type { CorrectionEvent } from './corrections';
import type { LeaveEvent } from './leave';
import { actorRef, seq } from './refs';
import { MOBILE_USER_AGENT, WEB_USER_AGENT } from './users';

interface Draft {
  at: IsoInstant;
  actorUserId: UserId | null;
  channel: Channel;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  entityLabel: string | null;
  changes: AuditChange[];
  override?: boolean;
}

export interface BuildAuditInput {
  employees: readonly EmployeeRow[];
  users: readonly User[];
  holidays: readonly Holiday[];
  leaveRequests: readonly LeaveRequest[];
  leaveEvents: readonly LeaveEvent[];
  corrections: readonly CorrectionRequest[];
  correctionEvents: readonly CorrectionEvent[];
}

const LEAVE_ACTION: Record<LeaveEvent['kind'], AuditAction> = {
  SUBMITTED: AuditAction.LEAVE_APPLIED,
  STEP_APPROVED: AuditAction.LEAVE_STEP_APPROVED,
  APPROVED: AuditAction.LEAVE_APPROVED,
  REJECTED: AuditAction.LEAVE_REJECTED,
  CANCELLED: AuditAction.LEAVE_CANCELLED,
};

const CORRECTION_ACTION: Record<CorrectionEvent['kind'], AuditAction> = {
  SUBMITTED: AuditAction.CORRECTION_REQUESTED,
  APPROVED: AuditAction.CORRECTION_APPROVED,
  REJECTED: AuditAction.CORRECTION_REJECTED,
  CANCELLED: AuditAction.CORRECTION_CANCELLED,
};

export function buildAuditLogs(ctx: SeedContext, input: BuildAuditInput): AuditLog[] {
  const rng = ctx.rng('audit');
  const usersById = new Map(input.users.map((u) => [u.id, u]));
  const employeesById = new Map(input.employees.map((e) => [e.id, e]));
  const requestsById = new Map(input.leaveRequests.map((r) => [r.id, r]));
  const correctionsById = new Map(input.corrections.map((c) => [c.id, c]));
  const label = (e: EmployeeRow) => `${e.employeeCode} · ${e.fullName}`;
  const alex = ADMIN_PERSONA.userId;
  const ceo = input.employees.find((e) => e.manager === null);
  const ceoUser = ceo?.userId ?? alex;
  const alexEmployee = employeesById.get(ADMIN_PERSONA.employeeId);
  /** Whoever ran HR on a given day: Alex once hired, the CEO before that. */
  const hrActorOn = (date: string): UserId =>
    alexEmployee && alexEmployee.dateOfJoining <= date ? alex : ceoUser;

  const drafts: Draft[] = [];

  // Employee lifecycle.
  for (const e of input.employees) {
    const created = e.createdAt;
    drafts.push({
      at: created,
      actorUserId: e.manager === null ? null : hrActorOn(created.slice(0, 10)),
      channel: e.manager === null ? Channel.SYSTEM : Channel.WEB,
      action: AuditAction.EMPLOYEE_CREATED,
      entityType: AuditEntityType.EMPLOYEE,
      entityId: e.id,
      entityLabel: label(e),
      changes: [
        { field: 'employeeCode', before: null, after: e.employeeCode },
        { field: 'workEmail', before: null, after: e.workEmail },
        { field: 'department', before: null, after: e.department?.name ?? null },
        { field: 'designation', before: null, after: e.designation?.title ?? null },
      ],
    });
    if (e.employmentStatus === EmploymentStatus.ON_NOTICE) {
      drafts.push({
        at: e.updatedAt,
        actorUserId: alex,
        channel: Channel.WEB,
        action: AuditAction.EMPLOYEE_UPDATED,
        entityType: AuditEntityType.EMPLOYEE,
        entityId: e.id,
        entityLabel: label(e),
        changes: [
          { field: 'employmentStatus', before: 'ACTIVE', after: 'ON_NOTICE' },
          { field: 'dateOfExit', before: null, after: e.dateOfExit },
        ],
      });
    }
    if (e.employmentStatus === EmploymentStatus.INACTIVE) {
      drafts.push({
        at: e.updatedAt,
        actorUserId: alex,
        channel: Channel.WEB,
        action: AuditAction.EMPLOYEE_DEACTIVATED,
        entityType: AuditEntityType.EMPLOYEE,
        entityId: e.id,
        entityLabel: label(e),
        changes: [
          { field: 'employmentStatus', before: 'ON_NOTICE', after: 'INACTIVE' },
          { field: 'dateOfExit', before: e.dateOfExit, after: e.dateOfExit },
        ],
      });
    }
    if (e.workSchedule && e.workSchedule.name !== 'General') {
      drafts.push({
        at: addMinutes(created, 20),
        actorUserId: hrActorOn(created.slice(0, 10)),
        channel: Channel.WEB,
        action: AuditAction.SCHEDULE_ASSIGNED,
        entityType: AuditEntityType.EMPLOYEE,
        entityId: e.id,
        entityLabel: label(e),
        changes: [{ field: 'workSchedule', before: 'General', after: e.workSchedule.name }],
      });
    }
  }

  // Reporting line and role changes.
  const jordan = employeesById.get(STAFF_PERSONA.employeeId);
  if (jordan?.manager) {
    drafts.push({
      at: ctx.clock.at(ctx.day(-200), 11 * 60 + 5),
      actorUserId: alex,
      channel: Channel.WEB,
      action: AuditAction.EMPLOYEE_MANAGER_ASSIGNED,
      entityType: AuditEntityType.EMPLOYEE,
      entityId: jordan.id,
      entityLabel: label(jordan),
      changes: [{ field: 'manager', before: 'Omar Farouk', after: jordan.manager.fullName }],
    });
  }
  const taylor = input.users.find(
    (u) => u.roles.includes('ADMIN') && u.id !== alex && u.id !== ceoUser,
  );
  if (taylor) {
    drafts.push({
      at: ctx.clock.at(ctx.day(-320), 14 * 60),
      actorUserId: alex,
      channel: Channel.WEB,
      action: AuditAction.USER_ROLES_ASSIGNED,
      entityType: AuditEntityType.USER,
      entityId: taylor.id,
      entityLabel: taylor.displayName,
      changes: [{ field: 'roles', before: ['STAFF'], after: taylor.roles }],
    });
  }

  // Settings and policy.
  drafts.push(
    {
      at: ctx.clock.at(ctx.day(-150), 16 * 60 + 12),
      actorUserId: alex,
      channel: Channel.WEB,
      action: AuditAction.SETTINGS_UPDATED,
      entityType: AuditEntityType.SETTINGS,
      entityId: DEMO_ORGANIZATION_ID,
      entityLabel: 'Company settings',
      changes: [{ field: 'weekStartsOn', before: 7, after: 1 }],
    },
    {
      at: ctx.clock.at(ctx.day(-95), 10 * 60 + 40),
      actorUserId: alex,
      channel: Channel.WEB,
      action: AuditAction.SETTINGS_UPDATED,
      entityType: AuditEntityType.SETTINGS,
      entityId: DEMO_ORGANIZATION_ID,
      entityLabel: 'Company settings',
      changes: [{ field: 'defaultScheduleId', before: null, after: 'sch-general' }],
    },
    {
      at: ctx.clock.at(ctx.day(-130), 15 * 60),
      actorUserId: alex,
      channel: Channel.WEB,
      action: AuditAction.LEAVE_POLICY_UPDATED,
      entityType: AuditEntityType.LEAVE_POLICY,
      entityId: 'lp-earned',
      entityLabel: 'Earned Leave policy',
      changes: [{ field: 'carryForwardMax', before: 3, after: 5 }],
    },
  );

  // Holidays: published at the start of the year.
  const publishOn =
    `${String(ctx.year)}-01-02` < ctx.today ? `${String(ctx.year)}-01-02` : ctx.day(-1);
  input.holidays.forEach((h, i) => {
    drafts.push({
      at: ctx.clock.at(publishOn, 10 * 60 + i),
      actorUserId: alex,
      channel: Channel.WEB,
      action: AuditAction.HOLIDAY_CREATED,
      entityType: AuditEntityType.HOLIDAY,
      entityId: h.id,
      entityLabel: `${h.name} (${h.date})`,
      changes: [
        { field: 'date', before: null, after: h.date },
        { field: 'name', before: null, after: h.name },
      ],
    });
  });

  // Leave decisions.
  for (const ev of input.leaveEvents) {
    const r = requestsById.get(ev.requestId);
    if (!r) continue;
    drafts.push({
      at: ev.at,
      actorUserId: ev.actorUserId,
      channel: Channel.WEB,
      action: LEAVE_ACTION[ev.kind],
      entityType: AuditEntityType.LEAVE_REQUEST,
      entityId: r.id,
      entityLabel: `${r.id} · ${r.employee.fullName} · ${r.leaveType.name}`,
      changes:
        ev.kind === 'SUBMITTED'
          ? [
              { field: 'startDate', before: null, after: r.startDate },
              { field: 'endDate', before: null, after: r.endDate },
              { field: 'totalDays', before: null, after: r.totalDays },
            ]
          : [
              {
                field: 'status',
                before: 'PENDING',
                after: ev.kind === 'STEP_APPROVED' ? 'PENDING' : ev.kind,
              },
              ...(ev.comment ? [{ field: 'comment', before: null, after: ev.comment }] : []),
            ],
      override: ev.override,
    });
  }

  // Corrections.
  for (const ev of input.correctionEvents) {
    const c = correctionsById.get(ev.correctionId);
    if (!c) continue;
    drafts.push({
      at: ev.at,
      actorUserId: ev.actorUserId,
      channel: Channel.WEB,
      action: CORRECTION_ACTION[ev.kind],
      entityType: AuditEntityType.CORRECTION_REQUEST,
      entityId: c.id,
      entityLabel: `${c.id} · ${c.employee.fullName} · ${c.workDate}`,
      changes:
        ev.kind === 'SUBMITTED'
          ? [
              { field: 'requestedCheckIn', before: c.originalCheckIn, after: c.requestedCheckIn },
              {
                field: 'requestedCheckOut',
                before: c.originalCheckOut,
                after: c.requestedCheckOut,
              },
            ]
          : [{ field: 'status', before: 'PENDING', after: ev.kind }],
    });
  }

  // Recent persona sign-ins.
  for (const p of DEMO_PERSONAS) {
    for (let d = 1; d <= 6; d += 1) {
      if (rng.chance(0.35)) continue;
      drafts.push({
        at: ctx.clock.at(ctx.day(-d), 8 * 60 + rng.int(30, 120)),
        actorUserId: p.userId,
        channel: rng.chance(0.25) ? Channel.MOBILE : Channel.WEB,
        action: AuditAction.LOGIN,
        entityType: AuditEntityType.USER,
        entityId: p.userId,
        entityLabel: p.displayName,
        changes: [],
      });
    }
  }

  drafts.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));

  return drafts.map((d, i): AuditLog => {
    const user = d.actorUserId ? usersById.get(d.actorUserId) : undefined;
    const actor: ActorRef | null = user ? actorRef(user) : null;
    const system = actor === null;
    const channel = system ? Channel.SYSTEM : d.channel;
    return {
      id: asAuditLogId(seq('aud', i + 1, 4)),
      occurredAt: d.at,
      actor,
      actorType: system ? ActorType.SYSTEM : ActorType.USER,
      channel,
      clientId: system ? null : channel === Channel.MOBILE ? 'mobile' : 'web',
      action: d.action,
      entityType: d.entityType,
      entityId: d.entityId,
      entityLabel: d.entityLabel,
      changes: d.changes,
      override: d.override ?? false,
      correlationId: `corr-${hex(rng, 12)}`,
      ipAddress: system ? null : `10.20.${rng.int(1, 254)}.${rng.int(1, 254)}`,
      userAgent: system ? null : channel === Channel.MOBILE ? MOBILE_USER_AGENT : WEB_USER_AGENT,
    };
  });
}
