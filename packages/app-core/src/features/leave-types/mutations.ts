import type {
  AppError,
  CreateLeaveTypeInput,
  UpdateLeaveTypeInput,
  VersionInput,
} from '@hrms/data-access';
import type { DataMode, LeaveType, LeaveTypeId } from '@hrms/domain';
import type { QueryKey, UseMutationResult } from '@tanstack/react-query';
import { useAppMutation } from '../../query/hooks';
import { auditKeys } from '../audit/keys';
import { leavePolicyKeys } from '../leave-policies/keys';
import { leaveKeys } from '../leave/keys';
import { leaveTypeKeys } from './keys';

/** A type change shows up in the apply drawer, balances, policies and the audit trail. */
function leaveTypeChangeKeys(mode: DataMode): readonly QueryKey[] {
  return [
    leaveTypeKeys.all(mode),
    leavePolicyKeys.all(mode),
    leaveKeys.all(mode),
    auditKeys.all(mode),
  ];
}

export function useCreateLeaveType(): UseMutationResult<LeaveType, AppError, CreateLeaveTypeInput> {
  return useAppMutation({
    mutationFn: (services, input: CreateLeaveTypeInput) => services.leaveTypes.create(input),
    invalidate: ({ mode }) => leaveTypeChangeKeys(mode),
  });
}

export interface UpdateLeaveTypeVariables {
  id: LeaveTypeId;
  input: UpdateLeaveTypeInput;
}

export function useUpdateLeaveType(): UseMutationResult<
  LeaveType,
  AppError,
  UpdateLeaveTypeVariables
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: UpdateLeaveTypeVariables) =>
      services.leaveTypes.update(id, input),
    invalidate: ({ mode }) => leaveTypeChangeKeys(mode),
  });
}

export interface LeaveTypeStatusVariables {
  id: LeaveTypeId;
  input: VersionInput;
}

export function useDeactivateLeaveType(): UseMutationResult<
  LeaveType,
  AppError,
  LeaveTypeStatusVariables
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: LeaveTypeStatusVariables) =>
      services.leaveTypes.deactivate(id, input),
    invalidate: ({ mode }) => leaveTypeChangeKeys(mode),
  });
}

export function useActivateLeaveType(): UseMutationResult<
  LeaveType,
  AppError,
  LeaveTypeStatusVariables
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: LeaveTypeStatusVariables) =>
      services.leaveTypes.activate(id, input),
    invalidate: ({ mode }) => leaveTypeChangeKeys(mode),
  });
}
