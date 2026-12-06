import type { CreateScheduleInput, ScheduleService } from '@hrms/data-access';
import { DomainError, asScheduleAssignmentId, asWorkScheduleId } from '@hrms/domain';
import type {
  ScheduleAssignment,
  Weekday,
  WorkSchedule,
  WorkScheduleId,
  WorkScheduleRef,
} from '@hrms/domain';
import { addDays, compareIsoDates, isIsoDate, isLocalTime } from '@hrms/shared-utils';
import type { MockContext } from '../context';
import { mockErrors } from '../engine/errors';

const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];

/**
 * `schedules` in demo mode (B17). Every signed-in user reads the schedules; writes and
 * assignments need `schedule:manage` (admin). Assignment history is visible to the
 * employee, their manager (`employee:read:team`) and admins.
 *
 * Rules:
 * - names are unique (case-insensitive); start ≠ end (end ≤ start = overnight shift);
 *   0–240 grace minutes; at least one working day
 * - exactly one schedule is the default: marking one default clears the others and sets
 *   `settings.defaultScheduleId`; the default cannot be un-marked directly
 * - `assign` closes the open assignment the day before `effectiveFrom`, drops assignments
 *   starting on or after it, and updates `employee.workSchedule` when it is already in effect
 *
 * Attendance (B18) and leave (B20) read `schedules`, `scheduleAssignments` and
 * `employees.workSchedule` straight from the DB.
 */
export function createScheduleService(ctx: MockContext): ScheduleService {
  const assignedCounts = (): Map<string, number> => {
    const counts = new Map<string, number>();
    for (const e of ctx.db.get('employees')) {
      const id = e.workSchedule?.id;
      if (id && (e.employmentStatus === 'ACTIVE' || e.employmentStatus === 'ON_NOTICE')) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
    return counts;
  };

  const view = (row: WorkSchedule, counts = assignedCounts()): WorkSchedule => ({
    ...row,
    workingDays: [...row.workingDays],
    assignedCount: counts.get(row.id) ?? 0,
  });

  const refOf = (row: Pick<WorkSchedule, 'id' | 'name'>): WorkScheduleRef => ({
    id: row.id,
    name: row.name,
  });

  const fieldsOf = (input: CreateScheduleInput, selfId: WorkScheduleId | null) => {
    const name = input.name.trim();
    if (name === '') throw mockErrors.validation('name', 'This field is required.', 'required');
    const clash = ctx.db
      .get('schedules')
      .some((s) => s.id !== selfId && s.name.toLowerCase() === name.toLowerCase());
    if (clash) {
      throw mockErrors.validation('name', 'A schedule with this name already exists.', 'taken');
    }
    if (!isLocalTime(input.startTime)) {
      throw mockErrors.validation('startTime', 'Enter a time as HH:mm (24-hour).');
    }
    if (!isLocalTime(input.endTime)) {
      throw mockErrors.validation('endTime', 'Enter a time as HH:mm (24-hour).');
    }
    if (input.startTime === input.endTime) {
      throw mockErrors.validation('endTime', 'Start and end time must differ.');
    }
    if (
      !Number.isInteger(input.graceMinutes) ||
      input.graceMinutes < 0 ||
      input.graceMinutes > 240
    ) {
      throw mockErrors.validation('graceMinutes', 'Use 0 to 240 whole minutes.');
    }
    const days = [...new Set(input.workingDays)].filter((d) => WEEKDAYS.includes(d));
    if (days.length === 0 || days.length !== input.workingDays.length) {
      throw mockErrors.validation('workingDays', 'Choose at least one working day, once each.');
    }
    return {
      name,
      startTime: input.startTime,
      endTime: input.endTime,
      graceMinutes: input.graceMinutes,
      workingDays: days.sort((a, b) => a - b),
    };
  };

  /** Make `id` the only default and point the company settings at it. */
  const makeDefault = (id: WorkScheduleId): void => {
    for (const other of ctx.db.query('schedules', (s) => s.isDefault && s.id !== id)) {
      ctx.db.update('schedules', other.id, { isDefault: false });
    }
    const settings = ctx.db.data.settings;
    if (settings.defaultScheduleId !== id) {
      ctx.db.setSingleton('settings', { ...settings, defaultScheduleId: id });
    }
  };

  return {
    list() {
      ctx.requireActor();
      const counts = assignedCounts();
      return Promise.resolve(
        ctx.db
          .get('schedules')
          .map((s) => view(s, counts))
          .sort(
            (a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name),
          ),
      );
    },

    get(id) {
      ctx.requireActor();
      return Promise.resolve(view(ctx.db.getById('schedules', id)));
    },

    create(input) {
      ctx.requirePermission('schedule:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const now = ctx.clock.nowIso();
          // The first schedule is always the default.
          const isDefault = input.isDefault || ctx.db.get('schedules').length === 0;
          const row = ctx.db.insert('schedules', {
            id: asWorkScheduleId(ctx.ids.next('sch')),
            ...fieldsOf(input, null),
            isDefault,
            assignedCount: 0,
            version: 1,
            createdAt: now,
            updatedAt: now,
          });
          if (isDefault) makeDefault(row.id);
          ctx.audit({
            action: 'SCHEDULE_CREATED',
            entityType: 'WORK_SCHEDULE',
            entityId: row.id,
            entityLabel: row.name,
            after: row,
          });
          return view(row);
        }),
      );
    },

    update(id, input) {
      ctx.requirePermission('schedule:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const before = ctx.db.getById('schedules', id);
          if (before.isDefault && !input.isDefault) {
            throw new DomainError(
              'VALIDATION_ERROR',
              'There must be a default schedule. Make another schedule the default instead.',
              { field: 'isDefault' },
            );
          }
          const after = ctx.db.update(
            'schedules',
            id,
            { ...fieldsOf(input, id), isDefault: input.isDefault },
            { expectedVersion: input.version },
          );
          if (after.isDefault) makeDefault(id);
          if (before.name !== after.name) {
            const ref = refOf(after);
            for (const e of ctx.db.query('employees', (row) => row.workSchedule?.id === id)) {
              ctx.db.update('employees', e.id, { workSchedule: ref });
            }
            for (const a of ctx.db.query('scheduleAssignments', (row) => row.schedule.id === id)) {
              ctx.db.update('scheduleAssignments', a.id, { schedule: ref });
            }
          }
          ctx.audit({
            action: 'SCHEDULE_UPDATED',
            entityType: 'WORK_SCHEDULE',
            entityId: id,
            entityLabel: after.name,
            before: view(before),
            after: view(after),
          });
          return view(after);
        }),
      );
    },

    assign(employeeId, input) {
      ctx.requirePermission('schedule:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const employee = ctx.db.getById('employees', employeeId);
          if (employee.employmentStatus === 'INACTIVE') {
            throw new DomainError(
              'EMPLOYEE_INACTIVE',
              'Schedules can only be assigned to active employees.',
            );
          }
          const schedule = ctx.db.findById('schedules', input.scheduleId);
          if (!schedule) throw mockErrors.validation('scheduleId', 'Choose an existing schedule.');
          const from = input.effectiveFrom.trim();
          if (!isIsoDate(from)) {
            throw mockErrors.validation('effectiveFrom', 'Enter a valid date (YYYY-MM-DD).');
          }

          const history = ctx.db.query('scheduleAssignments', (a) => a.employeeId === employeeId);
          const before = history.map((a) => ({ ...a }));
          for (const a of history) {
            if (compareIsoDates(a.effectiveFrom, from) >= 0) {
              ctx.db.remove('scheduleAssignments', a.id); // superseded future assignment
            } else if (a.effectiveTo === null || compareIsoDates(a.effectiveTo, from) >= 0) {
              ctx.db.update('scheduleAssignments', a.id, { effectiveTo: addDays(from, -1) });
            }
          }
          const assignment = ctx.db.insert('scheduleAssignments', {
            id: asScheduleAssignmentId(ctx.ids.next('sca')),
            employeeId,
            schedule: refOf(schedule),
            effectiveFrom: from,
            effectiveTo: null,
          });
          if (compareIsoDates(from, ctx.clock.today()) <= 0) {
            ctx.db.update('employees', employeeId, { workSchedule: refOf(schedule) });
          }
          ctx.audit({
            action: 'SCHEDULE_ASSIGNED',
            entityType: 'EMPLOYEE',
            entityId: employeeId,
            entityLabel: `${employee.employeeCode} · ${employee.fullName}`,
            before: { workSchedule: employee.workSchedule, assignments: before },
            after: {
              workSchedule: refOf(schedule),
              effectiveFrom: from,
            },
          });
          return assignment;
        }),
      );
    },

    assignments(employeeId) {
      ctx.requireVisible(employeeId, {
        teamPerm: 'employee:read:team',
        anyPerm: 'employee:read:any',
      });
      return Promise.resolve(
        ctx.db
          .query('scheduleAssignments', (a) => a.employeeId === employeeId)
          .sort((a, b) => compareIsoDates(b.effectiveFrom, a.effectiveFrom))
          .map((a): ScheduleAssignment => ({ ...a })),
      );
    },
  };
}
