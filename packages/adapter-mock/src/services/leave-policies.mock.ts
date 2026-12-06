import type { CreateLeavePolicyInput, LeavePolicyService } from '@hrms/data-access';
import { asLeavePolicyId } from '@hrms/domain';
import type { LeavePolicy, LeavePolicyId } from '@hrms/domain';
import { isIsoDate } from '@hrms/shared-utils';
import type { MockContext } from '../context';
import { mockErrors } from '../engine/errors';
import { toLeaveTypeRef } from './leave.shared';

const isHalfStep = (n: number) => Number.isFinite(n) && Math.round(n * 2) === n * 2;

/**
 * `leavePolicies` in demo mode (`leave:policy:manage`). Built with B20 because leave needs
 * it (entitlement, notice, max length, negative balance, day counting); the Settings UI
 * comes in B27. The policy in force for a date is the latest `effectiveFrom` ≤ that date.
 */
export function createLeavePolicyService(ctx: MockContext): LeavePolicyService {
  const normalize = (input: CreateLeavePolicyInput, selfId: LeavePolicyId | null) => {
    const type = ctx.db.findById('leaveTypes', input.leaveTypeId);
    if (!type) throw mockErrors.validation('leaveTypeId', 'Choose a leave type.');
    if (!isHalfStep(input.annualEntitlement) || input.annualEntitlement < 0) {
      throw mockErrors.validation('annualEntitlement', 'Use zero or more, in half days.');
    }
    if (input.annualEntitlement > 366) {
      throw mockErrors.validation('annualEntitlement', 'At most 366 days.');
    }
    if (!isHalfStep(input.carryForwardMax) || input.carryForwardMax < 0) {
      throw mockErrors.validation('carryForwardMax', 'Use zero or more, in half days.');
    }
    if (input.carryForwardMax > input.annualEntitlement) {
      throw mockErrors.validation(
        'carryForwardMax',
        'Carry-forward cannot exceed the annual entitlement.',
      );
    }
    if (
      input.maxConsecutiveDays !== null &&
      (!Number.isInteger(input.maxConsecutiveDays) || input.maxConsecutiveDays < 1)
    ) {
      throw mockErrors.validation('maxConsecutiveDays', 'At least 1 whole day, or no limit.');
    }
    if (
      !Number.isInteger(input.minNoticeDays) ||
      input.minNoticeDays < 0 ||
      input.minNoticeDays > 365
    ) {
      throw mockErrors.validation('minNoticeDays', 'Use 0–365 whole days.');
    }
    if (!isIsoDate(input.effectiveFrom)) {
      throw mockErrors.validation('effectiveFrom', 'Enter a valid date.');
    }
    const clash = ctx.db.query(
      'leavePolicies',
      (p) =>
        p.id !== selfId && p.leaveType.id === type.id && p.effectiveFrom === input.effectiveFrom,
    )[0];
    if (clash) {
      throw mockErrors.validation(
        'effectiveFrom',
        'This leave type already has a policy starting on that date.',
        'duplicate',
      );
    }
    return {
      leaveType: toLeaveTypeRef(type),
      annualEntitlement: input.annualEntitlement,
      accrualMethod: input.accrualMethod,
      carryForwardMax: input.carryForwardMax,
      maxConsecutiveDays: input.maxConsecutiveDays,
      minNoticeDays: input.minNoticeDays,
      allowNegativeBalance: input.allowNegativeBalance,
      countHolidaysAndWeekends: input.countHolidaysAndWeekends,
      effectiveFrom: input.effectiveFrom,
    };
  };

  return {
    list(filter) {
      ctx.requirePermission('leave:policy:manage');
      const typeId = filter?.leaveTypeId;
      return Promise.resolve(
        ctx.db
          .query('leavePolicies', (p) => typeId === undefined || p.leaveType.id === typeId)
          .sort((a, b) =>
            a.leaveType.name !== b.leaveType.name
              ? a.leaveType.name.localeCompare(b.leaveType.name)
              : a.effectiveFrom < b.effectiveFrom
                ? 1
                : -1,
          ),
      );
    },

    get(id) {
      ctx.requirePermission('leave:policy:manage');
      return Promise.resolve(ctx.db.getById('leavePolicies', id));
    },

    create(input) {
      ctx.requirePermission('leave:policy:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const policy: LeavePolicy = {
            id: asLeavePolicyId(ctx.ids.next('lp')),
            ...normalize(input, null),
            version: 1,
          };
          const stored = ctx.db.insert('leavePolicies', policy);
          ctx.audit({
            action: 'LEAVE_POLICY_CREATED',
            entityType: 'LEAVE_POLICY',
            entityId: stored.id,
            entityLabel: `${stored.leaveType.name} from ${stored.effectiveFrom}`,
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
          const before = ctx.db.getById('leavePolicies', id);
          const after = ctx.db.update('leavePolicies', id, normalize(input, id), {
            expectedVersion: input.version,
          });
          ctx.audit({
            action: 'LEAVE_POLICY_UPDATED',
            entityType: 'LEAVE_POLICY',
            entityId: id,
            entityLabel: `${after.leaveType.name} from ${after.effectiveFrom}`,
            before,
            after,
          });
          return after;
        }),
      );
    },
  };
}
