import type {
  CreateEmployeeInput,
  EmployeeListQuery,
  EmployeeLookups,
  EmployeeService,
  EmployeeSortField,
  ListQuery,
  Page,
  UpdateEmployeeInput,
} from '@hrms/data-access';
import {
  DomainError,
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  GENDERS,
  ROLES,
  asEmployeeId,
  asScheduleAssignmentId,
  asUserId,
  assertNoManagerCycle,
  fullName,
  nextEmployeeCodeAfter,
  parseEmployeeCode,
} from '@hrms/domain';
import type {
  DepartmentRef,
  DesignationRef,
  EmployeeId,
  EmployeeRef,
  EmployeeSummary,
  EmploymentStatus,
  Role,
  WorkScheduleRef,
} from '@hrms/domain';
import { isIsoDate } from '@hrms/shared-utils';
import type { EmployeeRow } from '@hrms/mock-data';
import type { MockContext } from '../context';
import { diffChanges } from '../engine/audit';
import { mockErrors } from '../engine/errors';
import { eq, listItems } from '../engine/query';
import type { ListOptions } from '../engine/query';
import { toEmployee, toEmployeeRef, toEmployeeSummary } from '../engine/views';

/**
 * `employees` in demo mode (B13 list, B14 create / edit / lifecycle).
 *
 * Scope: `employee:read:any` → the whole organization, `employee:read:team` → the actor's
 * direct reports only, nobody else may list. Single records outside the scope are
 * `not_found`. Departments, designations and schedules are read straight from their
 * tables (their own services belong to other batches).
 */

const READ_SCOPE = {
  selfPerm: 'employee:read:self',
  teamPerm: 'employee:read:team',
  anyPerm: 'employee:read:any',
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9][0-9 ()-]{5,18}[0-9]$/;

/** Employees who still count as working (can manage others, be a department head…). */
function isWorking(status: EmploymentStatus): boolean {
  return status === 'ACTIVE' || status === 'ON_NOTICE';
}

const SORT_ACCESSORS: NonNullable<ListOptions<EmployeeRow, EmployeeSortField>['accessors']> = {
  employeeCode: (e) => parseEmployeeCode(e.employeeCode) ?? e.employeeCode,
  firstName: (e) => e.firstName.toLowerCase(),
  lastName: (e) => e.lastName.toLowerCase(),
  workEmail: (e) => e.workEmail,
  department: (e) => e.department?.name.toLowerCase() ?? null,
  designation: (e) => e.designation?.title.toLowerCase() ?? null,
  employmentType: (e) => e.employmentType,
  employmentStatus: (e) => e.employmentStatus,
  dateOfJoining: (e) => e.dateOfJoining,
};

const DEFAULT_SORT = [
  { field: 'lastName', direction: 'asc' },
  { field: 'firstName', direction: 'asc' },
] as const;

/** Search, filter, sort and page employee rows, projected to summaries. */
function listRows(
  rows: readonly EmployeeRow[],
  query: ListQuery<EmployeeSortField> & Partial<EmployeeListQuery>,
): Page<EmployeeSummary> {
  const page = listItems(rows, query, {
    search: { q: query.q, fields: (e) => [e.fullName, e.employeeCode, e.workEmail] },
    filters: [
      eq((e) => e.department?.id, query.departmentId),
      eq((e) => e.designation?.id, query.designationId),
      eq((e) => e.employmentStatus, query.status),
      eq((e) => e.employmentType, query.employmentType),
      eq((e) => e.manager?.id, query.managerId),
    ],
    accessors: SORT_ACCESSORS,
    defaultSort: DEFAULT_SORT,
  });
  return { ...page, items: page.items.map(toEmployeeSummary) };
}

export function createEmployeeService(ctx: MockContext): EmployeeService {
  const label = (e: Pick<EmployeeRow, 'employeeCode' | 'fullName'>) =>
    `${e.employeeCode} · ${e.fullName}`;

  const departmentRef = (id: string | null): DepartmentRef | null => {
    if (id === null) return null;
    const department = ctx.db.findById('departments', id);
    if (department?.status !== 'ACTIVE') {
      throw mockErrors.validation('departmentId', 'Choose an active department.');
    }
    return { id: department.id, code: department.code, name: department.name };
  };

  const designationRef = (id: string | null): DesignationRef | null => {
    if (id === null) return null;
    const designation = ctx.db.findById('designations', id);
    if (designation?.status !== 'ACTIVE') {
      throw mockErrors.validation('designationId', 'Choose an active designation.');
    }
    return {
      id: designation.id,
      code: designation.code,
      title: designation.title,
      level: designation.level,
    };
  };

  const scheduleRef = (id: string | null): WorkScheduleRef | null => {
    if (id === null) return null;
    const schedule = ctx.db.findById('schedules', id);
    if (!schedule) throw mockErrors.validation('workScheduleId', 'Choose a work schedule.');
    return { id: schedule.id, name: schedule.name };
  };

  /** A manager must exist and still be working. */
  const managerRef = (id: string | null, field: string): EmployeeRef | null => {
    if (id === null) return null;
    const manager = ctx.db.findById('employees', id);
    if (!manager) throw mockErrors.validation(field, 'Choose an existing employee as manager.');
    if (!isWorking(manager.employmentStatus)) {
      throw new DomainError('EMPLOYEE_INACTIVE', 'The manager must be an active employee.', {
        field,
      });
    }
    return toEmployeeRef(manager);
  };

  /** Work email is unique per organization (employees and login accounts). */
  const assertUniqueEmail = (email: string, exceptEmployeeId?: EmployeeId) => {
    const normalized = email.trim().toLowerCase();
    const employee = ctx.db
      .get('employees')
      .find((e) => e.id !== exceptEmployeeId && e.workEmail.toLowerCase() === normalized);
    const user = ctx.db
      .get('users')
      .find((u) => u.employeeId !== exceptEmployeeId && u.email.toLowerCase() === normalized);
    if (employee || user) {
      throw new DomainError(
        'EMAIL_ALREADY_EXISTS',
        'Another employee already uses this work email.',
        { field: 'workEmail' },
      );
    }
  };

  /** Shape checks the backend would do (the form validates with `@hrms/validation`). */
  const assertProfileFields = (input: CreateEmployeeInput | UpdateEmployeeInput) => {
    const required = (field: 'firstName' | 'lastName', value: string) => {
      if (typeof value !== 'string' || value.trim() === '') {
        throw mockErrors.validation(field, 'This field is required.');
      }
    };
    required('firstName', input.firstName);
    required('lastName', input.lastName);
    if (typeof input.workEmail !== 'string' || !EMAIL_RE.test(input.workEmail.trim())) {
      throw mockErrors.validation('workEmail', 'Enter a valid email address.');
    }
    if (input.personalEmail !== null && !EMAIL_RE.test(input.personalEmail)) {
      throw mockErrors.validation('personalEmail', 'Enter a valid email address.');
    }
    if (input.phone !== null && !PHONE_RE.test(input.phone)) {
      throw mockErrors.validation('phone', 'Enter a valid phone number.');
    }
    if (!EMPLOYMENT_TYPES.includes(input.employmentType)) {
      throw mockErrors.validation('employmentType', 'Choose an employment type.');
    }
    if (input.gender !== null && !GENDERS.includes(input.gender)) {
      throw mockErrors.validation('gender', 'Choose a gender.');
    }
    if (!isIsoDate(input.dateOfJoining)) {
      throw mockErrors.validation('dateOfJoining', 'Enter a valid date (YYYY-MM-DD).');
    }
    if (input.dateOfBirth !== null) {
      if (!isIsoDate(input.dateOfBirth)) {
        throw mockErrors.validation('dateOfBirth', 'Enter a valid date (YYYY-MM-DD).');
      }
      if (input.dateOfBirth >= input.dateOfJoining) {
        throw mockErrors.validation(
          'dateOfBirth',
          'Date of birth must be before the joining date.',
        );
      }
    }
  };

  const assertRoles = (roles: readonly Role[], field = 'roles') => {
    const valid =
      roles.length > 0 &&
      roles.every((r) => ROLES.includes(r)) &&
      new Set(roles).size === roles.length;
    if (!valid) {
      throw mockErrors.validation(field, 'Choose at least one role (each once).');
    }
  };

  const view = (row: EmployeeRow) => toEmployee(row, ctx.db.data);

  /** Refresh the copies of an employee's ref (name, code) held by their direct reports. */
  const syncManagerRefs = (row: EmployeeRow) => {
    const ref = toEmployeeRef(row);
    for (const report of ctx.db.query('employees', (e) => e.manager?.id === row.id)) {
      if (JSON.stringify(report.manager) !== JSON.stringify(ref)) {
        // Denormalized copy only: not a change to the report, so no version bump needed.
        ctx.db.update('employees', report.id, { manager: ref });
      }
    }
  };

  const visibleRow = (id: EmployeeId): EmployeeRow => {
    ctx.requireVisible(id, READ_SCOPE);
    return ctx.db.getById('employees', id);
  };

  return {
    list(query) {
      const actor = ctx.requirePermission('employee:read:team');
      const org = actor.permissions.includes('employee:read:any');
      const team = org ? null : ctx.teamMemberIds();
      const rows = team
        ? ctx.db.query('employees', (e) => team.has(e.id))
        : ctx.db.get('employees');
      return Promise.resolve(listRows(rows, query));
    },

    get(id) {
      return Promise.resolve(view(visibleRow(id)));
    },

    team(id, query = {}) {
      const manager = visibleRow(id);
      const reports = ctx.db.query('employees', (e) => e.manager?.id === manager.id);
      return Promise.resolve(listRows(reports, query));
    },

    lookups() {
      ctx.requirePermission('employee:read:team');
      const byName =
        <T>(read: (x: T) => string) =>
        (a: T, b: T) =>
          read(a).localeCompare(read(b));
      const lookups: EmployeeLookups = {
        departments: ctx.db
          .query('departments', (d) => d.status === 'ACTIVE')
          .map((d) => ({ id: d.id, code: d.code, name: d.name }))
          .sort(byName((d) => d.name)),
        designations: ctx.db
          .query('designations', (d) => d.status === 'ACTIVE')
          .map((d) => ({ id: d.id, code: d.code, title: d.title, level: d.level }))
          .sort(byName((d) => d.title)),
        schedules: ctx.db
          .get('schedules')
          .map((s) => ({ id: s.id, name: s.name }))
          .sort(byName((s) => s.name)),
      };
      return Promise.resolve(lookups);
    },

    create(input) {
      ctx.requirePermission('employee:create');
      assertProfileFields(input);
      assertRoles(input.roles);
      if (input.roles.includes('ADMIN')) ctx.requirePermission('user:assign-roles');
      return Promise.resolve(
        ctx.transaction(() => {
          const workEmail = input.workEmail.trim().toLowerCase();
          assertUniqueEmail(workEmail);
          const department = departmentRef(input.departmentId);
          const designation = designationRef(input.designationId);
          const manager = managerRef(input.reportingManagerId, 'reportingManagerId');
          const workSchedule = scheduleRef(input.workScheduleId);

          const employeeCode = nextEmployeeCodeAfter(
            ctx.db.get('employees').map((e) => e.employeeCode),
          );
          ctx.db.setSingleton('sequences', {
            ...ctx.db.data.sequences,
            employeeCode: (parseEmployeeCode(employeeCode) ?? 0) + 1,
          });
          const id = asEmployeeId(ctx.ids.next('emp'));
          const userId = asUserId(ctx.ids.next('usr'));
          const now = ctx.clock.nowIso();
          const name = fullName(input.firstName, input.lastName);

          const row: EmployeeRow = {
            id,
            employeeCode,
            firstName: input.firstName.trim(),
            lastName: input.lastName.trim(),
            fullName: name,
            workEmail,
            avatarUrl: null,
            department,
            designation,
            manager,
            employmentType: input.employmentType,
            employmentStatus: 'ACTIVE',
            dateOfJoining: input.dateOfJoining,
            version: 1,
            createdAt: now,
            updatedAt: now,
            phone: input.phone,
            personalEmail: input.personalEmail,
            dateOfBirth: input.dateOfBirth,
            gender: input.gender,
            address: input.address,
            emergencyContact: input.emergencyContact,
            dateOfExit: null,
            timeZone: input.timeZone,
            userId,
            roles: [...input.roles],
            workSchedule,
          };
          const created = ctx.db.insert('employees', row);
          ctx.db.insert('users', {
            id: userId,
            organizationId: ctx.db.data.organization.id,
            employeeId: id,
            email: workEmail,
            displayName: name,
            roles: [...input.roles],
            status: 'PENDING_ACTIVATION',
            lastLoginAt: null,
            version: 1,
          });
          if (workSchedule) {
            ctx.db.insert('scheduleAssignments', {
              id: asScheduleAssignmentId(ctx.ids.next('sa')),
              employeeId: id,
              schedule: workSchedule,
              effectiveFrom: input.dateOfJoining,
              effectiveTo: null,
            });
          }
          ctx.audit({
            action: 'EMPLOYEE_CREATED',
            entityType: 'EMPLOYEE',
            entityId: id,
            entityLabel: label(created),
            after: created,
          });
          if (manager) {
            const managerUser = ctx.db.findById('employees', manager.id)?.userId;
            ctx.notify([managerUser], {
              type: 'EMPLOYEE_ONBOARDED',
              title: 'New team member',
              body: `${name} (${employeeCode}) now reports to you.`,
              link: { entityType: 'EMPLOYEE', entityId: id },
            });
          }
          return view(created);
        }),
      );
    },

    update(id, input) {
      ctx.requirePermission('employee:update');
      const before = visibleRow(id);
      assertProfileFields(input);
      return Promise.resolve(
        ctx.transaction(() => {
          const workEmail = input.workEmail.trim().toLowerCase();
          assertUniqueEmail(workEmail, id);
          const name = fullName(input.firstName, input.lastName);
          const after = ctx.db.update(
            'employees',
            id,
            {
              firstName: input.firstName.trim(),
              lastName: input.lastName.trim(),
              fullName: name,
              workEmail,
              personalEmail: input.personalEmail,
              phone: input.phone,
              dateOfBirth: input.dateOfBirth,
              gender: input.gender,
              address: input.address,
              emergencyContact: input.emergencyContact,
              department:
                input.departmentId === before.department?.id
                  ? before.department
                  : departmentRef(input.departmentId),
              designation:
                input.designationId === before.designation?.id
                  ? before.designation
                  : designationRef(input.designationId),
              employmentType: input.employmentType,
              dateOfJoining: input.dateOfJoining,
              timeZone: input.timeZone,
            },
            { expectedVersion: input.version },
          );
          if (after.userId) {
            const user = ctx.db.findById('users', after.userId);
            if (user && (user.email !== workEmail || user.displayName !== name)) {
              ctx.db.update('users', user.id, { email: workEmail, displayName: name });
            }
          }
          syncManagerRefs(after);
          ctx.audit({
            action: 'EMPLOYEE_UPDATED',
            entityType: 'EMPLOYEE',
            entityId: id,
            entityLabel: label(after),
            before,
            after,
          });
          return view(after);
        }),
      );
    },

    activate(id, input) {
      ctx.requirePermission('employee:deactivate');
      const before = visibleRow(id);
      if (before.employmentStatus === 'ACTIVE') {
        throw mockErrors.of('INVALID_STATE_TRANSITION', 'This employee is already active.');
      }
      return Promise.resolve(
        ctx.transaction(() => {
          const after = ctx.db.update(
            'employees',
            id,
            { employmentStatus: 'ACTIVE', dateOfExit: null },
            { expectedVersion: input.version },
          );
          const user = after.userId ? ctx.db.findById('users', after.userId) : undefined;
          if (user?.status === 'DISABLED') ctx.db.update('users', user.id, { status: 'ACTIVE' });
          ctx.audit({
            action: 'EMPLOYEE_ACTIVATED',
            entityType: 'EMPLOYEE',
            entityId: id,
            entityLabel: label(after),
            before,
            after,
          });
          return view(after);
        }),
      );
    },

    deactivate(id, input) {
      const actor = ctx.requirePermission('employee:deactivate');
      const before = visibleRow(id);
      if (actor.employee?.id === id) {
        throw mockErrors.validation('status', 'You cannot deactivate your own account.');
      }
      const target = input.status as EmploymentStatus;
      if (target === 'ACTIVE' || !EMPLOYMENT_STATUSES.includes(target)) {
        throw mockErrors.validation('status', 'Choose On notice, Inactive or Terminated.');
      }
      if (!isIsoDate(input.exitDate)) {
        throw mockErrors.validation('exitDate', 'Enter a valid date (YYYY-MM-DD).');
      }
      if (input.exitDate < before.dateOfJoining) {
        throw mockErrors.validation('exitDate', 'The exit date cannot be before the joining date.');
      }
      if (typeof input.reason !== 'string' || input.reason.trim() === '') {
        throw mockErrors.validation('reason', 'Enter a reason.');
      }
      // ACTIVE → any; ON_NOTICE → INACTIVE / TERMINATED; inactive ones stay as they are.
      const allowed =
        before.employmentStatus === 'ACTIVE' ||
        (before.employmentStatus === 'ON_NOTICE' && target !== 'ON_NOTICE');
      if (!allowed) {
        throw mockErrors.of('INVALID_STATE_TRANSITION', 'This employee is already inactive.');
      }
      return Promise.resolve(
        ctx.transaction(() => {
          const after = ctx.db.update(
            'employees',
            id,
            { employmentStatus: target, dateOfExit: input.exitDate },
            { expectedVersion: input.version },
          );
          if (target !== 'ON_NOTICE' && after.userId) {
            const user = ctx.db.findById('users', after.userId);
            if (user && user.status !== 'DISABLED') {
              ctx.db.update('users', user.id, { status: 'DISABLED' });
            }
            for (const session of ctx.db.query(
              'sessions',
              (s) => s.userId === after.userId && s.revokedAt === null,
            )) {
              ctx.db.update('sessions', session.id, { revokedAt: ctx.clock.nowIso() });
            }
          }
          ctx.audit({
            action: 'EMPLOYEE_DEACTIVATED',
            entityType: 'EMPLOYEE',
            entityId: id,
            entityLabel: label(after),
            changes: [
              ...diffChanges(before, after),
              { field: 'reason', before: null, after: input.reason.trim() },
            ],
          });
          return view(after);
        }),
      );
    },

    assignManager(id, input) {
      ctx.requirePermission('employee:assign-manager');
      const before = visibleRow(id);
      return Promise.resolve(
        ctx.transaction(() => {
          const manager = managerRef(input.managerId, 'managerId');
          if (manager) {
            try {
              assertNoManagerCycle(
                id,
                manager.id,
                (employeeId) => ctx.db.findById('employees', employeeId)?.manager?.id,
              );
            } catch (error) {
              if (error instanceof DomainError) {
                throw new DomainError(error.code, error.message, { field: 'managerId' });
              }
              throw error;
            }
          }
          const after = ctx.db.update(
            'employees',
            id,
            { manager },
            { expectedVersion: input.version },
          );
          ctx.audit({
            action: 'EMPLOYEE_MANAGER_ASSIGNED',
            entityType: 'EMPLOYEE',
            entityId: id,
            entityLabel: label(after),
            before,
            after,
          });
          if (manager && manager.id !== before.manager?.id) {
            ctx.notify([ctx.db.findById('employees', manager.id)?.userId], {
              type: 'EMPLOYEE_ONBOARDED',
              title: 'New team member',
              body: `${after.fullName} (${after.employeeCode}) now reports to you.`,
              link: { entityType: 'EMPLOYEE', entityId: id },
            });
          }
          return view(after);
        }),
      );
    },

    assignRoles(id, input) {
      const actor = ctx.requirePermission('user:assign-roles');
      const before = visibleRow(id);
      assertRoles(input.roles);
      if (actor.employee?.id === id && !input.roles.includes('ADMIN')) {
        throw mockErrors.validation('roles', 'You cannot remove your own Admin role.');
      }
      return Promise.resolve(
        ctx.transaction(() => {
          const after = ctx.db.update(
            'employees',
            id,
            { roles: [...input.roles] },
            { expectedVersion: input.version },
          );
          if (after.userId && ctx.db.findById('users', after.userId)) {
            ctx.db.update('users', after.userId, { roles: [...input.roles] });
          }
          ctx.audit({
            action: 'USER_ROLES_ASSIGNED',
            entityType: 'EMPLOYEE',
            entityId: id,
            entityLabel: label(after),
            before,
            after,
          });
          return view(after);
        }),
      );
    },
  };
}
