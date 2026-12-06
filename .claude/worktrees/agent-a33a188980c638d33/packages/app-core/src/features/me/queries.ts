import type { AppError } from '@hrms/data-access';
import type { CurrentUser, Employee, Session } from '@hrms/domain';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { useSessionStore } from '../../session/hooks';
import { meKeys } from './keys';

/** `GET /me`, fetched only while signed in. */
export function useMe(): UseQueryResult<CurrentUser, AppError> {
  const authenticated = useSessionStore((s) => s.status === 'authenticated');
  return useAppQuery({
    queryKey: meKeys.current,
    queryFn: (services) => services.me.get(),
    enabled: authenticated,
  });
}

/** The signed-in user's full employee profile (B12). */
export function useMyProfile(): UseQueryResult<Employee, AppError> {
  const authenticated = useSessionStore((s) => s.status === 'authenticated');
  return useAppQuery({
    queryKey: meKeys.profile,
    queryFn: (services) => services.me.getProfile(),
    enabled: authenticated,
  });
}

/** Signed-in devices of the current user, the current one first (B12). */
export function useMySessions(): UseQueryResult<Session[], AppError> {
  const authenticated = useSessionStore((s) => s.status === 'authenticated');
  return useAppQuery({
    queryKey: meKeys.sessions,
    queryFn: (services) => services.me.listSessions(),
    enabled: authenticated,
  });
}
