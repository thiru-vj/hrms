import type { AppError, ChangePasswordInput, UpdateProfileInput } from '@hrms/data-access';
import type { Employee, SessionId } from '@hrms/domain';
import type { UseMutationResult } from '@tanstack/react-query';
import { useAppMutation } from '../../query/hooks';
import type { NoResult } from '../../query/hooks';
import { employeeKeys } from '../employees/keys';
import { meKeys } from './keys';

/** Save the allow-listed profile fields; refreshes the profile and the employee caches. */
export function useUpdateProfile(): UseMutationResult<Employee, AppError, UpdateProfileInput> {
  return useAppMutation({
    mutationFn: (services, input: UpdateProfileInput) => services.me.updateProfile(input),
    invalidate: ({ mode, data }) => [
      meKeys.all(mode),
      employeeKeys.lists(mode),
      employeeKeys.detail(mode, data.id),
    ],
  });
}

export function useChangePassword(): UseMutationResult<NoResult, AppError, ChangePasswordInput> {
  return useAppMutation({
    mutationFn: (services, input: ChangePasswordInput) => services.me.changePassword(input),
  });
}

/** Sign out another device. */
export function useRevokeSession(): UseMutationResult<NoResult, AppError, SessionId> {
  return useAppMutation({
    mutationFn: (services, id: SessionId) => services.me.revokeSession(id),
    invalidate: ({ mode }) => [meKeys.sessions(mode)],
  });
}
