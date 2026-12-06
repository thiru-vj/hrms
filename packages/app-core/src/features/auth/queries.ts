import type { AppError } from '@hrms/data-access';
import type { DemoPersona } from '@hrms/domain';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAppQuery } from '../../query/hooks';
import { useDataMode } from '../../session/hooks';
import { authKeys } from './keys';

/** Demo persona cards for the login page (disabled outside demo mode). */
export function usePersonas(): UseQueryResult<DemoPersona[], AppError> {
  const mode = useDataMode();
  return useAppQuery({
    queryKey: authKeys.personas,
    queryFn: (services) => services.auth.listPersonas(),
    enabled: mode === 'demo',
    staleTime: Infinity,
  });
}
