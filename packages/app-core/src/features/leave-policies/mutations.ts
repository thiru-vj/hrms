import type { AppError, CreateLeavePolicyInput, UpdateLeavePolicyInput } from '@hrms/data-access';
import type { DataMode, LeavePolicy, LeavePolicyId } from '@hrms/domain';
import type { QueryKey, UseMutationResult } from '@tanstack/react-query';
import { useAppMutation } from '../../query/hooks';
import { auditKeys } from '../audit/keys';
import { leaveKeys } from '../leave/keys';
import { leavePolicyKeys } from './keys';

/** A policy change alters previews and new balances. */
function leavePolicyChangeKeys(mode: DataMode): readonly QueryKey[] {
  return [leavePolicyKeys.all(mode), leaveKeys.all(mode), auditKeys.all(mode)];
}

export function useCreateLeavePolicy(): UseMutationResult<
  LeavePolicy,
  AppError,
  CreateLeavePolicyInput
> {
  return useAppMutation({
    mutationFn: (services, input: CreateLeavePolicyInput) => services.leavePolicies.create(input),
    invalidate: ({ mode }) => leavePolicyChangeKeys(mode),
  });
}

export interface UpdateLeavePolicyVariables {
  id: LeavePolicyId;
  input: UpdateLeavePolicyInput;
}

export function useUpdateLeavePolicy(): UseMutationResult<
  LeavePolicy,
  AppError,
  UpdateLeavePolicyVariables
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: UpdateLeavePolicyVariables) =>
      services.leavePolicies.update(id, input),
    invalidate: ({ mode }) => leavePolicyChangeKeys(mode),
  });
}
