import type { AppError } from '@hrms/data-access';
import type { UseMutationResult } from '@tanstack/react-query';
import { useAppMutation } from '../../query/hooks';
import type { NoResult, NoVariables } from '../../query/hooks';
import { queryKeys } from '../../query/keys';
import { useSessionActions } from '../../session/hooks';

/** "Reset demo data": re-seed, refetch everything for the mode, re-check the session. */
export function useResetDemoData(): UseMutationResult<NoResult, AppError, NoVariables> {
  const actions = useSessionActions();
  return useAppMutation<NoResult>({
    mutationFn: (services) => services.system.resetDemoData(),
    invalidate: ({ mode }) => [queryKeys.root(mode)],
    onSuccess: async () => {
      await actions.restore();
    },
  });
}
