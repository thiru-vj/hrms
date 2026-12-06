import type {
  CreateDesignationInput,
  DesignationService,
  DesignationSortField,
} from '@hrms/data-access';
import { DomainError, asDesignationId, wouldCreateHierarchyCycle } from '@hrms/domain';
import type { Designation, DesignationId, DesignationRef } from '@hrms/domain';
import type { EmployeeRow } from '@hrms/mock-data';
import type { MockContext } from '../context';
import { mockErrors } from '../engine/errors';
import { eq, listItems } from '../engine/query';

/** Counts toward `employeeCount`: active and on-notice employees (same rule as the seed). */
function isCurrentEmployee(e: Pick<EmployeeRow, 'employmentStatus'>): boolean {
  return e.employmentStatus === 'ACTIVE' || e.employmentStatus === 'ON_NOTICE';
}

/**
 * `designations` in demo mode (B16). Reads need `designation:read` (every persona); writes
 * need `designation:manage` (admin). `employeeCount` is derived from the employee table.
 *
 * Rules:
 * - codes are unique (case-insensitive); `level` is 1 (junior) … 20
 * - the parent ("reports into") is optional, must be active and must not create a cycle
 * - deactivate is refused while current employees hold the designation or it has active
 *   child designations → `INVALID_STATE_TRANSITION` (conflict) with counts in `details`
 * - changing code / title / level cascades the `DesignationRef` copies
 */
export function createDesignationService(ctx: MockContext): DesignationService {
  const employeeCounts = (): Map<string, number> => {
    const counts = new Map<string, number>();
    for (const e of ctx.db.get('employees')) {
      const id = e.designation?.id;
      if (id && isCurrentEmployee(e)) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  };

  const view = (row: Designation, counts = employeeCounts()): Designation => ({
    ...row,
    employeeCount: counts.get(row.id) ?? 0,
  });

  const refOf = (row: Pick<Designation, 'id' | 'code' | 'title' | 'level'>): DesignationRef => ({
    id: row.id,
    code: row.code,
    title: row.title,
    level: row.level,
  });

  const labelOf = (d: Pick<Designation, 'code' | 'title'>) => `${d.code} · ${d.title}`;

  const fieldsOf = (input: CreateDesignationInput, selfId: DesignationId | null) => {
    const code = input.code.trim().toUpperCase();
    const clash = ctx.db
      .get('designations')
      .some((d) => d.id !== selfId && d.code.toUpperCase() === code);
    if (clash) {
      throw mockErrors.validation('code', 'A designation with this code already exists.', 'taken');
    }
    if (!Number.isInteger(input.level) || input.level < 1 || input.level > 20) {
      throw mockErrors.validation('level', 'Level must be a whole number from 1 to 20.');
    }
    let parent: DesignationRef | null = null;
    if (input.parentId !== null) {
      const row = ctx.db.findById('designations', input.parentId);
      if (!row) throw mockErrors.validation('parentId', 'Choose an existing designation.');
      if (row.status !== 'ACTIVE') {
        throw mockErrors.validation('parentId', 'The parent designation is inactive.', 'inactive');
      }
      if (
        selfId !== null &&
        wouldCreateHierarchyCycle<string>(
          selfId,
          input.parentId,
          (id) => ctx.db.findById('designations', id)?.parent?.id ?? undefined,
        )
      ) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'A designation cannot report into itself or one of its own children.',
          { field: 'parentId' },
        );
      }
      parent = refOf(row);
    }
    return { code, title: input.title.trim(), level: input.level, parent };
  };

  const cascadeRef = (before: Designation, after: Designation): void => {
    if (
      before.code === after.code &&
      before.title === after.title &&
      before.level === after.level
    ) {
      return;
    }
    const ref = refOf(after);
    for (const e of ctx.db.query('employees', (row) => row.designation?.id === after.id)) {
      ctx.db.update('employees', e.id, { designation: ref });
    }
    for (const d of ctx.db.query('designations', (row) => row.parent?.id === after.id)) {
      ctx.db.update('designations', d.id, { parent: ref });
    }
  };

  const transition = (
    id: DesignationId,
    version: number,
    status: Designation['status'],
  ): Designation =>
    ctx.transaction(() => {
      const before = ctx.db.getById('designations', id);
      if (before.version !== version) throw mockErrors.of('VERSION_CONFLICT');
      if (before.status === status) {
        throw mockErrors.of(
          'INVALID_STATE_TRANSITION',
          `This designation is already ${status === 'ACTIVE' ? 'active' : 'inactive'}.`,
        );
      }
      if (status === 'INACTIVE') {
        const activeEmployees = employeeCounts().get(id) ?? 0;
        const activeChildren = ctx.db.query(
          'designations',
          (d) => d.parent?.id === id && d.status === 'ACTIVE',
        ).length;
        if (activeEmployees > 0 || activeChildren > 0) {
          throw mockErrors.of(
            'INVALID_STATE_TRANSITION',
            activeEmployees > 0
              ? `${activeEmployees} active ${activeEmployees === 1 ? 'employee holds' : 'employees hold'} this designation. Change their designation first.`
              : 'Active designations report into this one. Move or deactivate them first.',
            { activeEmployees, activeChildren },
          );
        }
      } else if (before.parent) {
        const parent = ctx.db.findById('designations', before.parent.id);
        if (parent && parent.status !== 'ACTIVE') {
          throw mockErrors.of(
            'INVALID_STATE_TRANSITION',
            `Activate the parent designation (${parent.title}) first.`,
          );
        }
      }
      const after = ctx.db.update('designations', id, { status }, { expectedVersion: version });
      ctx.audit({
        action: status === 'ACTIVE' ? 'DESIGNATION_ACTIVATED' : 'DESIGNATION_DEACTIVATED',
        entityType: 'DESIGNATION',
        entityId: id,
        entityLabel: labelOf(after),
        before,
        after,
      });
      return view(after);
    });

  return {
    list(query) {
      ctx.requirePermission('designation:read');
      const counts = employeeCounts();
      const rows = ctx.db.get('designations').map((d) => view(d, counts));
      return Promise.resolve(
        listItems<Designation, DesignationSortField>(rows, query, {
          search: { q: query.q, fields: (d) => [d.title, d.code] },
          filters: [
            eq((d) => d.status, query.status),
            eq((d) => d.level, query.level),
            eq((d) => d.parent?.id ?? null, query.parentId),
          ],
          accessors: {
            code: (d) => d.code,
            title: (d) => d.title.toLowerCase(),
            level: (d) => d.level,
            employeeCount: (d) => d.employeeCount,
            status: (d) => d.status,
          },
          defaultSort: [
            { field: 'level', direction: 'desc' },
            { field: 'title', direction: 'asc' },
          ],
        }),
      );
    },

    listAll(filter = {}) {
      ctx.requirePermission('designation:read');
      const counts = employeeCounts();
      return Promise.resolve(
        ctx.db
          .get('designations')
          .filter((d) => filter.status === undefined || d.status === filter.status)
          .map((d) => view(d, counts))
          .sort((a, b) => b.level - a.level || a.title.localeCompare(b.title)),
      );
    },

    get(id) {
      ctx.requirePermission('designation:read');
      return Promise.resolve(view(ctx.db.getById('designations', id)));
    },

    create(input) {
      ctx.requirePermission('designation:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const now = ctx.clock.nowIso();
          const row = ctx.db.insert('designations', {
            id: asDesignationId(ctx.ids.next('des')),
            ...fieldsOf(input, null),
            employeeCount: 0,
            status: 'ACTIVE',
            version: 1,
            createdAt: now,
            updatedAt: now,
          });
          ctx.audit({
            action: 'DESIGNATION_CREATED',
            entityType: 'DESIGNATION',
            entityId: row.id,
            entityLabel: labelOf(row),
            after: row,
          });
          return view(row);
        }),
      );
    },

    update(id, input) {
      ctx.requirePermission('designation:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const before = ctx.db.getById('designations', id);
          const after = ctx.db.update('designations', id, fieldsOf(input, id), {
            expectedVersion: input.version,
          });
          cascadeRef(before, after);
          ctx.audit({
            action: 'DESIGNATION_UPDATED',
            entityType: 'DESIGNATION',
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
      ctx.requirePermission('designation:manage');
      return Promise.resolve(transition(id, input.version, 'INACTIVE'));
    },

    activate(id, input) {
      ctx.requirePermission('designation:manage');
      return Promise.resolve(transition(id, input.version, 'ACTIVE'));
    },
  };
}
