import type {
  CreateDepartmentInput,
  DepartmentService,
  DepartmentSortField,
  EmployeeSortField,
  UpdateDepartmentInput,
} from '@hrms/data-access';
import { DomainError, asDepartmentId, wouldCreateHierarchyCycle } from '@hrms/domain';
import type {
  Department,
  DepartmentId,
  DepartmentRef,
  EmployeeId,
  EmployeeRef,
  EmployeeSummary,
} from '@hrms/domain';
import type { EmployeeRow } from '@hrms/mock-data';
import type { MockContext } from '../context';
import { mockErrors } from '../engine/errors';
import { eq, listItems, matchesSearch } from '../engine/query';
import { toEmployeeRef, toEmployeeSummary } from '../engine/views';

/** Counts toward `memberCount`: active and on-notice employees (same rule as the seed). */
function isCurrentEmployee(e: Pick<EmployeeRow, 'employmentStatus'>): boolean {
  return e.employmentStatus === 'ACTIVE' || e.employmentStatus === 'ON_NOTICE';
}

const DEFAULT_CANDIDATE_LIMIT = 20;
const MAX_CANDIDATE_LIMIT = 100;

/**
 * `departments` in demo mode (B15). Reads need `department:read` (every persona); writes
 * need `department:manage` (admin). `memberCount` is derived from the employee table on
 * every read, so it stays right when employees move.
 *
 * Rules:
 * - codes are unique (case-insensitive)
 * - the parent is optional, must be an active department and must not create a cycle
 * - the head must be a current (active or on-notice) employee → `EMPLOYEE_INACTIVE`
 * - deactivate is refused while the department has current members or active
 *   sub-departments → `DEPARTMENT_HAS_ACTIVE_MEMBERS` (conflict) with counts in `details`
 * - renaming cascades the `DepartmentRef` copies on employees and child departments
 */
export function createDepartmentService(ctx: MockContext): DepartmentService {
  const memberCounts = (): Map<string, number> => {
    const counts = new Map<string, number>();
    for (const e of ctx.db.get('employees')) {
      const id = e.department?.id;
      if (id && isCurrentEmployee(e)) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  };

  const view = (row: Department, counts = memberCounts()): Department => ({
    ...row,
    memberCount: counts.get(row.id) ?? 0,
  });

  const refOf = (row: Pick<Department, 'id' | 'code' | 'name'>): DepartmentRef => ({
    id: row.id,
    code: row.code,
    name: row.name,
  });

  const assertUniqueCode = (code: string, exceptId?: DepartmentId): void => {
    const clash = ctx.db
      .get('departments')
      .some((d) => d.id !== exceptId && d.code.toUpperCase() === code.toUpperCase());
    if (clash) {
      throw mockErrors.validation('code', 'A department with this code already exists.', 'taken');
    }
  };

  const resolveParent = (
    parentId: DepartmentId | null,
    selfId: DepartmentId | null,
  ): DepartmentRef | null => {
    if (parentId === null) return null;
    const parent = ctx.db.findById('departments', parentId);
    if (!parent) throw mockErrors.validation('parentId', 'Choose an existing department.');
    if (parent.status !== 'ACTIVE') {
      throw mockErrors.validation('parentId', 'The parent department is inactive.', 'inactive');
    }
    if (
      selfId !== null &&
      wouldCreateHierarchyCycle<string>(
        selfId,
        parentId,
        (id) => ctx.db.findById('departments', id)?.parent?.id ?? undefined,
      )
    ) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'A department cannot sit under itself or one of its sub-departments.',
        { field: 'parentId' },
      );
    }
    return refOf(parent);
  };

  const resolveHead = (headId: EmployeeId | null): EmployeeRef | null => {
    if (headId === null) return null;
    const employee = ctx.db.findById('employees', headId);
    if (!employee) throw mockErrors.validation('headEmployeeId', 'Choose an existing employee.');
    if (!isCurrentEmployee(employee)) {
      throw new DomainError(
        'EMPLOYEE_INACTIVE',
        'The department head must be an active employee.',
        {
          field: 'headEmployeeId',
        },
      );
    }
    return toEmployeeRef(employee);
  };

  /** Keep the denormalized `DepartmentRef` copies in step after a code / name change. */
  const cascadeRef = (before: Department, after: Department): void => {
    if (before.code === after.code && before.name === after.name) return;
    const ref = refOf(after);
    for (const e of ctx.db.query('employees', (row) => row.department?.id === after.id)) {
      ctx.db.update('employees', e.id, { department: ref });
    }
    for (const d of ctx.db.query('departments', (row) => row.parent?.id === after.id)) {
      ctx.db.update('departments', d.id, { parent: ref });
    }
  };

  const fieldsOf = (input: CreateDepartmentInput, selfId: DepartmentId | null) => ({
    code: input.code.trim().toUpperCase(),
    name: input.name.trim(),
    description: input.description?.trim() ? input.description.trim() : null,
    parent: resolveParent(input.parentId, selfId),
    head: resolveHead(input.headEmployeeId),
  });

  const labelOf = (d: Pick<Department, 'code' | 'name'>) => `${d.code} · ${d.name}`;

  return {
    list(query) {
      ctx.requirePermission('department:read');
      const counts = memberCounts();
      const rows = ctx.db.get('departments').map((d) => view(d, counts));
      return Promise.resolve(
        listItems<Department, DepartmentSortField>(rows, query, {
          search: { q: query.q, fields: (d) => [d.name, d.code, d.head?.fullName] },
          filters: [
            eq((d) => d.status, query.status),
            eq((d) => d.parent?.id ?? null, query.parentId),
          ],
          accessors: {
            code: (d) => d.code,
            name: (d) => d.name.toLowerCase(),
            memberCount: (d) => d.memberCount,
            status: (d) => d.status,
          },
          defaultSort: [{ field: 'name', direction: 'asc' }],
        }),
      );
    },

    listAll(filter = {}) {
      ctx.requirePermission('department:read');
      const counts = memberCounts();
      return Promise.resolve(
        ctx.db
          .get('departments')
          .filter((d) => filter.status === undefined || d.status === filter.status)
          .map((d) => view(d, counts))
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
    },

    get(id) {
      ctx.requirePermission('department:read');
      return Promise.resolve(view(ctx.db.getById('departments', id)));
    },

    create(input) {
      ctx.requirePermission('department:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const fields = fieldsOf(input, null);
          assertUniqueCode(fields.code);
          const now = ctx.clock.nowIso();
          const row = ctx.db.insert('departments', {
            id: asDepartmentId(ctx.ids.next('dep')),
            ...fields,
            memberCount: 0,
            status: 'ACTIVE',
            version: 1,
            createdAt: now,
            updatedAt: now,
          });
          ctx.audit({
            action: 'DEPARTMENT_CREATED',
            entityType: 'DEPARTMENT',
            entityId: row.id,
            entityLabel: labelOf(row),
            after: row,
          });
          return view(row);
        }),
      );
    },

    update(id, input: UpdateDepartmentInput) {
      ctx.requirePermission('department:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const before = ctx.db.getById('departments', id);
          const fields = fieldsOf(input, id);
          assertUniqueCode(fields.code, id);
          const after = ctx.db.update('departments', id, fields, {
            expectedVersion: input.version,
          });
          cascadeRef(before, after);
          ctx.audit({
            action: 'DEPARTMENT_UPDATED',
            entityType: 'DEPARTMENT',
            entityId: id,
            entityLabel: labelOf(after),
            before: view(before),
            after: view(after),
          });
          return view(after);
        }),
      );
    },

    deactivate(id, input) {
      ctx.requirePermission('department:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const before = ctx.db.getById('departments', id);
          if (before.version !== input.version) throw mockErrors.of('VERSION_CONFLICT');
          if (before.status !== 'ACTIVE') {
            throw mockErrors.of('INVALID_STATE_TRANSITION', 'This department is already inactive.');
          }
          const activeMembers = memberCounts().get(id) ?? 0;
          const activeSubDepartments = ctx.db.query(
            'departments',
            (d) => d.parent?.id === id && d.status === 'ACTIVE',
          ).length;
          if (activeMembers > 0 || activeSubDepartments > 0) {
            const reasons = [
              activeMembers > 0
                ? `${activeMembers} active ${activeMembers === 1 ? 'member' : 'members'}`
                : null,
              activeSubDepartments > 0
                ? `${activeSubDepartments} active ${
                    activeSubDepartments === 1 ? 'sub-department' : 'sub-departments'
                  }`
                : null,
            ].filter(Boolean);
            throw mockErrors.of(
              'DEPARTMENT_HAS_ACTIVE_MEMBERS',
              `This department still has ${reasons.join(' and ')}. Move them first.`,
              { activeMembers, activeSubDepartments },
            );
          }
          const after = ctx.db.update(
            'departments',
            id,
            { status: 'INACTIVE' },
            { expectedVersion: input.version },
          );
          ctx.audit({
            action: 'DEPARTMENT_DEACTIVATED',
            entityType: 'DEPARTMENT',
            entityId: id,
            entityLabel: labelOf(after),
            before,
            after,
          });
          return view(after);
        }),
      );
    },

    activate(id, input) {
      ctx.requirePermission('department:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const before = ctx.db.getById('departments', id);
          if (before.version !== input.version) throw mockErrors.of('VERSION_CONFLICT');
          if (before.status === 'ACTIVE') {
            throw mockErrors.of('INVALID_STATE_TRANSITION', 'This department is already active.');
          }
          const parent = before.parent ? ctx.db.findById('departments', before.parent.id) : null;
          if (parent && parent.status !== 'ACTIVE') {
            throw mockErrors.of(
              'INVALID_STATE_TRANSITION',
              `Activate the parent department (${parent.name}) first.`,
            );
          }
          const after = ctx.db.update(
            'departments',
            id,
            { status: 'ACTIVE' },
            { expectedVersion: input.version },
          );
          ctx.audit({
            action: 'DEPARTMENT_ACTIVATED',
            entityType: 'DEPARTMENT',
            entityId: id,
            entityLabel: labelOf(after),
            before,
            after,
          });
          return view(after);
        }),
      );
    },

    assignHead(id, input) {
      ctx.requirePermission('department:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const before = ctx.db.getById('departments', id);
          const head = resolveHead(input.headEmployeeId);
          const after = ctx.db.update(
            'departments',
            id,
            { head },
            { expectedVersion: input.version },
          );
          ctx.audit({
            action: 'DEPARTMENT_HEAD_ASSIGNED',
            entityType: 'DEPARTMENT',
            entityId: id,
            entityLabel: labelOf(after),
            before: { head: before.head },
            after: { head: after.head },
          });
          if (head && head.id !== before.head?.id) {
            const headUser = ctx.db.findById('employees', head.id)?.userId;
            ctx.notify([headUser], {
              type: 'SYSTEM',
              title: 'You are now a department head',
              body: `You were made head of ${after.name}.`,
              link: { entityType: 'DEPARTMENT', entityId: id },
            });
          }
          return view(after);
        }),
      );
    },

    listMembers(id, query) {
      ctx.requirePermission('department:read');
      ctx.db.getById('departments', id);
      const rows = ctx.db
        .query('employees', (e) => e.department?.id === id)
        .map((e) => toEmployeeSummary(e));
      return Promise.resolve(
        listItems<EmployeeSummary, EmployeeSortField>(rows, query, {
          search: {
            q: query.q,
            fields: (e) => [e.fullName, e.employeeCode, e.workEmail],
          },
          filters: [eq((e) => e.employmentStatus, query.status)],
          accessors: {
            employeeCode: (e) => e.employeeCode,
            firstName: (e) => e.firstName.toLowerCase(),
            lastName: (e) => e.lastName.toLowerCase(),
            workEmail: (e) => e.workEmail,
            department: (e) => e.department?.name ?? null,
            designation: (e) => e.designation?.title ?? null,
            employmentType: (e) => e.employmentType,
            employmentStatus: (e) => e.employmentStatus,
            dateOfJoining: (e) => e.dateOfJoining,
          },
          defaultSort: [
            { field: 'firstName', direction: 'asc' },
            { field: 'lastName', direction: 'asc' },
          ],
        }),
      );
    },

    headCandidates(query = {}) {
      ctx.requirePermission('department:manage');
      const rawLimit = Number.isFinite(query.limit)
        ? Math.floor(query.limit ?? DEFAULT_CANDIDATE_LIMIT)
        : DEFAULT_CANDIDATE_LIMIT;
      const limit = Math.min(MAX_CANDIDATE_LIMIT, Math.max(1, rawLimit));
      return Promise.resolve(
        ctx.db
          .get('employees')
          .filter(
            (e) =>
              isCurrentEmployee(e) &&
              matchesSearch(query.q, [e.fullName, e.employeeCode, e.workEmail]),
          )
          .sort((a, b) => a.fullName.localeCompare(b.fullName))
          .slice(0, limit)
          .map(toEmployeeRef),
      );
    },
  };
}
