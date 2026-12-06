import type {
  AppError,
  CreateDesignationInput,
  UpdateDesignationInput,
  VersionInput,
} from '@hrms/data-access';
import type { DataMode, Designation, DesignationId } from '@hrms/domain';
import type { UseMutationResult } from '@tanstack/react-query';
import { useAppMutation } from '../../query/hooks';
import { employeeKeys } from '../employees/keys';
import { designationKeys } from './keys';

/** Designation changes show up in employee rows (title / level cascade). */
const afterDesignationChange = ({ mode }: { mode: DataMode }) => [
  designationKeys.all(mode),
  employeeKeys.all(mode),
];

export function useCreateDesignation(): UseMutationResult<
  Designation,
  AppError,
  CreateDesignationInput
> {
  return useAppMutation({
    mutationFn: (services, input: CreateDesignationInput) => services.designations.create(input),
    invalidate: afterDesignationChange,
  });
}

export interface UpdateDesignationVariables {
  id: DesignationId;
  input: UpdateDesignationInput;
}

export function useUpdateDesignation(): UseMutationResult<
  Designation,
  AppError,
  UpdateDesignationVariables
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: UpdateDesignationVariables) =>
      services.designations.update(id, input),
    invalidate: afterDesignationChange,
  });
}

export interface DesignationStatusVariables {
  id: DesignationId;
  input: VersionInput;
}

/** Refused with `INVALID_STATE_TRANSITION` while active employees or children use it. */
export function useDeactivateDesignation(): UseMutationResult<
  Designation,
  AppError,
  DesignationStatusVariables
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: DesignationStatusVariables) =>
      services.designations.deactivate(id, input),
    invalidate: afterDesignationChange,
  });
}

export function useActivateDesignation(): UseMutationResult<
  Designation,
  AppError,
  DesignationStatusVariables
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: DesignationStatusVariables) =>
      services.designations.activate(id, input),
    invalidate: afterDesignationChange,
  });
}
