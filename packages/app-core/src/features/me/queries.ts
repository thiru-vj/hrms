import type { AppError } from '@hrms/data-access';
import type { CurrentUser } from '@hrms/domain';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { useSessionStore } from '../../session/hooks';
import { meKeys } from './keys';

/** `GET /me`, fetched only while signed in. Profile queries land in B12. */
export function useMe(): UseQueryResult<CurrentUser, AppError> {
  const authenticated = useSessionStore((s) => s.status === 'authenticated');
  return useAppQuery({
    queryKey: meKeys.current,
    queryFn: (services) => services.me.get(),
    enabled: authenticated,
  });
}
