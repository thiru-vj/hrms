import type { CreateLeaveTypeInput, LeaveTypeService } from '@hrms/data-access';
import { asLeaveTypeId } from '@hrms/domain';
import type { LeaveType, LeaveTypeId, RecordStatus } from '@hrms/domain';
import type { MockContext } from '../context';
import { mockErrors } from '../engine/errors';

const CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{1,19}$/;

/**
 * `leaveTypes` in demo mode (`leave:policy:manage`). Built with B20 because leave needs it;
 * the Settings UI comes in B27. Renaming a type also renames the refs embedded in its
 * policies, balances and requests, so lists stay consistent.
 */
export function createLeaveTypeService(ctx: MockContext): LeaveTypeService {
  const normalize = (input: CreateLeaveTypeInput, selfId: LeaveTypeId | null) => {
    const code = input.code.trim().toUpperCase();
    const name = input.name.trim();
    if (!CODE_PATTERN.test(code)) {
      throw mockErrors.validation('code', 'Use 2–20 letters, digits, dashes or underscores.');
    }
    if (name === '') throw mockErrors.validation('name', 'Enter a name.');
    const clash = ctx.db.query(
      'leaveTypes',
      (t) => t.id !== selfId && (t.code === code || t.name.toLowerCase() === name.toLowerCase()),
    )[0];
    if (clash) {
      throw clash.code === code
        ? mockErrors.validation('code', 'Another leave type already uses this code.', 'duplicate')
        : mockErrors.validation('name', 'Another leave type already uses this name.', 'duplicate');
    }
    return {
      code,
      name,
      description: input.description?.trim() ? input.description.trim() : null,
      isPaid: input.isPaid,
      requiresBalance: input.requiresBalance,
      allowHalfDay: input.allowHalfDay,
    };
  };

  /** Copy a renamed type into every row that embeds its ref. */
  const syncRefs = (type: LeaveType) => {
    const ref = { id: type.id, code: type.code, name: type.name };
    for (const p of ctx.db.query('leavePolicies', (r) => r.leaveType.id === type.id)) {
      ctx.db.update('leavePolicies', p.id, { leaveType: ref });
    }
    for (const b of ctx.db.query('leaveBalances', (r) => r.leaveType.id === type.id)) {
      ctx.db.update('leaveBalances', b.id, { leaveType: ref });
    }
    for (const r of ctx.db.query('leaveRequests', (x) => x.leaveType.id === type.id)) {
      ctx.db.update('leaveRequests', r.id, { leaveType: ref });
    }
  };

  const setStatus = (id: LeaveTypeId, version: number, status: RecordStatus) => {
    ctx.requirePermission('leave:policy:manage');
    return ctx.transaction(() => {
      const before = ctx.db.getById('leaveTypes', id);
      if (before.status === status) {
        throw mockErrors.of(
          'INVALID_STATE_TRANSITION',
          `This leave type is already ${status.toLowerCase()}.`,
        );
      }
      const after = ctx.db.update('leaveTypes', id, { status }, { expectedVersion: version });
      ctx.audit({
        action: status === 'ACTIVE' ? 'LEAVE_TYPE_ACTIVATED' : 'LEAVE_TYPE_DEACTIVATED',
        entityType: 'LEAVE_TYPE',
        entityId: id,
        entityLabel: after.name,
        before,
        after,
      });
      return after;
    });
  };

  return {
    list(filter) {
      ctx.requirePermission('leave:policy:manage');
      const status = filter?.status;
      return Promise.resolve(
        ctx.db.query('leaveTypes', (t) => status === undefined || t.status === status),
      );
    },

    get(id) {
      ctx.requirePermission('leave:policy:manage');
      return Promise.resolve(ctx.db.getById('leaveTypes', id));
    },

    create(input) {
      ctx.requirePermission('leave:policy:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const fields = normalize(input, null);
          const type: LeaveType = {
            id: asLeaveTypeId(ctx.ids.next('lt')),
            ...fields,
            status: 'ACTIVE',
            version: 1,
          };
          const stored = ctx.db.insert('leaveTypes', type);
          ctx.audit({
            action: 'LEAVE_TYPE_CREATED',
            entityType: 'LEAVE_TYPE',
            entityId: stored.id,
            entityLabel: stored.name,
            after: stored,
          });
          return stored;
        }),
      );
    },

    update(id, input) {
      ctx.requirePermission('leave:policy:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const before = ctx.db.getById('leaveTypes', id);
          const fields = normalize(input, id);
          const after = ctx.db.update('leaveTypes', id, fields, { expectedVersion: input.version });
          if (after.code !== before.code || after.name !== before.name) syncRefs(after);
          ctx.audit({
            action: 'LEAVE_TYPE_UPDATED',
            entityType: 'LEAVE_TYPE',
            entityId: id,
            entityLabel: after.name,
            before,
            after,
          });
          return after;
        }),
      );
    },

    deactivate(id, input) {
      return Promise.resolve(setStatus(id, input.version, 'INACTIVE'));
    },

    activate(id, input) {
      return Promise.resolve(setStatus(id, input.version, 'ACTIVE'));
    },
  };
}
