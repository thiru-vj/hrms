import type {
  CorrectionListQuery,
  CorrectionService,
  CorrectionSortField,
  CreateCorrectionInput,
} from '@hrms/data-access';
import {
  AttendanceSource,
  CorrectionStatus,
  asAttendanceRecordId,
  asCorrectionRequestId,
} from '@hrms/domain';
import type {
  ActorRef,
  CorrectionRequest,
  CorrectionRequestId,
  IsoInstant,
  UserId,
} from '@hrms/domain';
import type { EmployeeRow } from '@hrms/mock-data';
import { isLocalTime, zonedDateTimeToInstant } from '@hrms/shared-utils';
import type { MockContext } from '../context';
import type { Actor } from '../engine/actor';
import { mockErrors } from '../engine/errors';
import { hasPermission } from '../engine/guard';
import { eq, listItems } from '../engine/query';
import type { Filter } from '../engine/query';
import { toEmployeeRef } from '../engine/views';
import {
  evaluateRecord,
  isBefore,
  isEmployedOn,
  recordOn,
  requireIsoDate,
  scheduleFor,
  snapshotOf,
  todayIn,
  zoneOf,
} from './attendance.support';

const SELF = 'attendance:self';
const REVIEW = 'attendance:correction:review';
/** Org-wide reviewers (admins) hold this on top of `REVIEW`. */
const REVIEW_ANY = 'attendance:read:any';
const MAX_REASON = 500;

function requireSelfEmployee(ctx: MockContext): { actor: Actor; employee: EmployeeRow } {
  const actor = ctx.requirePermission(SELF);
  if (!actor.employee) throw mockErrors.forbidden({ reason: 'NO_EMPLOYEE_PROFILE' });
  return { actor, employee: actor.employee };
}

function actorRefOf(actor: Actor): ActorRef {
  return {
    userId: actor.user.id,
    employeeId: actor.employee?.id ?? null,
    name: actor.employee?.fullName ?? actor.user.displayName,
  };
}

/** May the actor review requests of `employeeId` (admin: anyone; manager: direct reports)? */
function canReview(ctx: MockContext, actor: Actor, employeeId: string): boolean {
  if (!hasPermission(actor, REVIEW)) return false;
  if (hasPermission(actor, REVIEW_ANY)) return true;
  return ctx.isTeamMember(employeeId as EmployeeRow['id']);
}

/** The request when the actor owns it or may review it; else `not_found`. */
function requireVisibleCorrection(ctx: MockContext, id: CorrectionRequestId): CorrectionRequest {
  const actor = ctx.requireActor();
  const row = ctx.db.findById('corrections', id);
  if (!row) throw mockErrors.notFound({ id });
  const own = row.employee.id === actor.employee?.id;
  if (!own && !canReview(ctx, actor, row.employee.id)) throw mockErrors.notFound({ id });
  return row;
}

/** Users who review `employee`'s requests: the manager, else every admin (never the requester). */
function reviewerUserIds(ctx: MockContext, employee: EmployeeRow): UserId[] {
  const manager = employee.manager ? ctx.db.findById('employees', employee.manager.id) : undefined;
  if (manager?.userId && manager.employmentStatus !== 'INACTIVE') return [manager.userId];
  return ctx.db
    .query('users', (u) => u.status === 'ACTIVE' && u.roles.includes('ADMIN'))
    .map((u) => u.id)
    .filter((id) => id !== employee.userId);
}

function requireText(value: unknown, field: string, label: string): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text === '') throw mockErrors.validation(field, `Enter a ${label}.`, 'required');
  if (text.length > MAX_REASON) {
    throw mockErrors.validation(field, `At most ${String(MAX_REASON)} characters.`, 'too_long');
  }
  return text;
}

function optionalTime(value: unknown, field: string): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || !isLocalTime(value)) {
    throw mockErrors.validation(field, 'Enter a time as HH:mm.');
  }
  return value;
}

/**
 * A pending request may be decided once. Wrong state → `INVALID_STATE_TRANSITION`; a stale
 * `version` → `VERSION_CONFLICT` (checked by the DB update).
 */
function requirePending(row: CorrectionRequest): void {
  if (row.status !== CorrectionStatus.PENDING) {
    throw mockErrors.of('INVALID_STATE_TRANSITION', 'This request has already been decided.');
  }
}

/** The reviewer may decide on this request: in scope, and not their own. */
function requireReviewer(ctx: MockContext, row: CorrectionRequest): Actor {
  const actor = ctx.requirePermission(REVIEW);
  if (row.employee.id === actor.employee?.id) throw mockErrors.of('SELF_APPROVAL_NOT_ALLOWED');
  if (!canReview(ctx, actor, row.employee.id)) throw mockErrors.notFound({ id: row.id });
  return actor;
}

const ACCESSORS = {
  workDate: (c: CorrectionRequest) => c.workDate,
  createdAt: (c: CorrectionRequest) => c.createdAt,
  status: (c: CorrectionRequest) => c.status,
  employeeName: (c: CorrectionRequest) => c.employee.fullName,
} satisfies Record<CorrectionSortField, (c: CorrectionRequest) => unknown>;

function inRange(query: CorrectionListQuery): Filter<CorrectionRequest> {
  if (query.from === undefined && query.to === undefined) return null;
  return (c) =>
    (query.from === undefined || c.workDate >= query.from) &&
    (query.to === undefined || c.workDate <= query.to);
}

/**
 * `corrections` in demo mode (B19). Requesters fix a past day; the manager (direct reports)
 * or an admin approves or rejects. Approval rewrites the attendance record and re-evaluates
 * it with the domain `evaluateDay`. Every decision is audited and notifies the requester.
 */
export function createCorrectionService(ctx: MockContext): CorrectionService {
  return {
    create(input: CreateCorrectionInput) {
      const { employee } = requireSelfEmployee(ctx);
      const zone = zoneOf(ctx, employee);
      const workDate = requireIsoDate(input.workDate, 'workDate');
      const today = todayIn(ctx, zone);
      if (workDate >= today) {
        throw mockErrors.validation('workDate', 'Pick a past day.', 'not_past');
      }
      if (!isEmployedOn(employee, workDate)) {
        throw mockErrors.validation('workDate', 'You were not employed on that day.');
      }
      const checkInTime = optionalTime(input.checkInTime, 'checkInTime');
      const checkOutTime = optionalTime(input.checkOutTime, 'checkOutTime');
      if (checkInTime === null && checkOutTime === null) {
        throw mockErrors.validation('checkInTime', 'Enter a check-in or a check-out time.');
      }
      const reason = requireText(input.reason, 'reason', 'reason');
      const duplicate = ctx.db.query(
        'corrections',
        (c) =>
          c.employee.id === employee.id &&
          c.workDate === workDate &&
          c.status === CorrectionStatus.PENDING,
      );
      if (duplicate.length > 0) {
        throw mockErrors.of(
          'INVALID_STATE_TRANSITION',
          'A correction for this day is already waiting for review.',
        );
      }

      const record = recordOn(ctx, employee.id, workDate) ?? null;
      const requestedCheckIn: IsoInstant | null = checkInTime
        ? zonedDateTimeToInstant(workDate, checkInTime, zone)
        : (record?.checkInAt ?? null);
      const requestedCheckOut: IsoInstant | null = checkOutTime
        ? zonedDateTimeToInstant(workDate, checkOutTime, zone)
        : (record?.checkOutAt ?? null);
      if (requestedCheckIn === null) {
        throw mockErrors.validation('checkInTime', 'There is no check-in that day; enter one.');
      }
      if (requestedCheckOut !== null && !isBefore(requestedCheckIn, requestedCheckOut)) {
        throw mockErrors.validation('checkOutTime', 'Check-out must be after check-in.');
      }

      return Promise.resolve(
        ctx.transaction(() => {
          const row = ctx.db.insert('corrections', {
            id: asCorrectionRequestId(ctx.ids.next('cr')),
            employee: toEmployeeRef(employee),
            attendanceRecordId: record?.id ?? null,
            workDate,
            originalCheckIn: record?.checkInAt ?? null,
            originalCheckOut: record?.checkOutAt ?? null,
            requestedCheckIn,
            requestedCheckOut,
            reason,
            status: CorrectionStatus.PENDING,
            reviewer: null,
            reviewedAt: null,
            reviewComment: null,
            version: 1,
            createdAt: ctx.clock.nowIso(),
          });
          ctx.audit({
            action: 'CORRECTION_REQUESTED',
            entityType: 'CORRECTION_REQUEST',
            entityId: row.id,
            entityLabel: `${employee.employeeCode} · ${workDate}`,
            after: row,
          });
          ctx.notify(reviewerUserIds(ctx, employee), {
            type: 'CORRECTION_SUBMITTED',
            title: 'Attendance correction to review',
            body: `${employee.fullName} asked to correct ${workDate}.`,
            link: { entityType: 'CORRECTION_REQUEST', entityId: row.id },
          });
          return row;
        }),
      );
    },

    list(query) {
      let items: readonly CorrectionRequest[];
      if (query.scope === 'review') {
        const actor = ctx.requirePermission(REVIEW);
        const any = hasPermission(actor, REVIEW_ANY);
        const team = any ? null : ctx.teamMemberIds();
        items = ctx.db.query(
          'corrections',
          (c) => c.employee.id !== actor.employee?.id && (team === null || team.has(c.employee.id)),
        );
      } else {
        const { employee } = requireSelfEmployee(ctx);
        items = ctx.db.query('corrections', (c) => c.employee.id === employee.id);
      }
      return Promise.resolve(
        listItems(items, query, {
          filters: [
            eq((c) => c.status, query.status),
            eq((c) => c.employee.id, query.employeeId),
            inRange(query),
          ],
          accessors: ACCESSORS,
          defaultSort: [{ field: 'createdAt', direction: 'desc' }],
        }),
      );
    },

    get(id) {
      return Promise.resolve(requireVisibleCorrection(ctx, id));
    },

    approve(id, input) {
      const row = requireVisibleCorrection(ctx, id);
      const actor = requireReviewer(ctx, row);
      requirePending(row);
      const comment = typeof input.comment === 'string' ? input.comment.trim() || null : null;
      const employee = ctx.db.getById('employees', row.employee.id);
      return Promise.resolve(
        ctx.transaction(() => {
          // Apply the times to the record (creating it if the day had none) and re-evaluate.
          const existing = recordOn(ctx, employee.id, row.workDate);
          const zone = existing?.zoneId ?? zoneOf(ctx, employee);
          const schedule = scheduleFor(ctx, employee, row.workDate);
          const snapshot = existing?.schedule ?? (schedule ? snapshotOf(schedule) : null);
          const times = {
            employeeId: employee.id,
            workDate: row.workDate,
            checkInAt: row.requestedCheckIn,
            checkOutAt: row.requestedCheckOut,
            zoneId: zone,
          };
          const evaluation = evaluateRecord(ctx, times, snapshot);
          const record = existing
            ? ctx.db.update('attendance', existing.id, {
                ...times,
                ...evaluation,
                schedule: snapshot,
                source: AttendanceSource.CORRECTION,
              })
            : ctx.db.insert('attendance', {
                id: asAttendanceRecordId(ctx.ids.next('att')),
                ...times,
                ...evaluation,
                schedule: snapshot,
                source: AttendanceSource.CORRECTION,
                version: 1,
              });
          const final = ctx.db.update(
            'corrections',
            id,
            {
              status: CorrectionStatus.APPROVED,
              reviewer: actorRefOf(actor),
              reviewedAt: ctx.clock.nowIso(),
              reviewComment: comment,
              attendanceRecordId: record.id,
            },
            { expectedVersion: input.version },
          );

          const correlationId = ctx.ids.correlationId();
          const label = `${employee.employeeCode} · ${row.workDate}`;
          ctx.audit({
            action: 'CORRECTION_APPROVED',
            entityType: 'CORRECTION_REQUEST',
            entityId: id,
            entityLabel: label,
            before: row,
            after: final,
            correlationId,
          });
          ctx.audit({
            action: 'CORRECTION_APPROVED',
            entityType: 'ATTENDANCE_RECORD',
            entityId: record.id,
            entityLabel: label,
            before: existing ?? null,
            after: record,
            correlationId,
          });
          ctx.notify([employee.userId], {
            type: 'CORRECTION_APPROVED',
            title: 'Attendance correction approved',
            body: `Your correction for ${row.workDate} was approved by ${actorRefOf(actor).name}.`,
            link: { entityType: 'CORRECTION_REQUEST', entityId: id },
          });
          return final;
        }),
      );
    },

    reject(id, input) {
      const row = requireVisibleCorrection(ctx, id);
      const actor = requireReviewer(ctx, row);
      requirePending(row);
      const comment = requireText(input.comment, 'comment', 'comment');
      const employee = ctx.db.getById('employees', row.employee.id);
      return Promise.resolve(
        ctx.transaction(() => {
          const after = ctx.db.update(
            'corrections',
            id,
            {
              status: CorrectionStatus.REJECTED,
              reviewer: actorRefOf(actor),
              reviewedAt: ctx.clock.nowIso(),
              reviewComment: comment,
            },
            { expectedVersion: input.version },
          );
          ctx.audit({
            action: 'CORRECTION_REJECTED',
            entityType: 'CORRECTION_REQUEST',
            entityId: id,
            entityLabel: `${employee.employeeCode} · ${row.workDate}`,
            before: row,
            after,
          });
          ctx.notify([employee.userId], {
            type: 'CORRECTION_REJECTED',
            title: 'Attendance correction rejected',
            body: `Your correction for ${row.workDate} was rejected: ${comment}`,
            link: { entityType: 'CORRECTION_REQUEST', entityId: id },
          });
          return after;
        }),
      );
    },

    cancel(id, input) {
      const { employee } = requireSelfEmployee(ctx);
      const row = ctx.db.findById('corrections', id);
      if (row?.employee.id !== employee.id) throw mockErrors.notFound({ id });
      requirePending(row);
      return Promise.resolve(
        ctx.transaction(() => {
          const after = ctx.db.update(
            'corrections',
            id,
            { status: CorrectionStatus.CANCELLED },
            { expectedVersion: input.version },
          );
          ctx.audit({
            action: 'CORRECTION_CANCELLED',
            entityType: 'CORRECTION_REQUEST',
            entityId: id,
            entityLabel: `${employee.employeeCode} · ${row.workDate}`,
            before: row,
            after,
          });
          return after;
        }),
      );
    },
  };
}
