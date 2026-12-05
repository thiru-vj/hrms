import type { AppError, LoginInput } from '@hrms/data-access';
import type { AuthSession, DataMode, PersonaKey } from '@hrms/domain';
import { useMutation } from '@tanstack/react-query';
import type { UseMutationResult } from '@tanstack/react-query';
import type { NoResult, NoVariables } from '../../query/hooks';
import { useSessionActions } from '../../session/hooks';

/**
 * Sign-in / sign-out / mode switch as mutations (pending + error state for the UI).
 * They go through the session actions, which update the session store and clear the cache.
 */
export function useLoginAsPersona(): UseMutationResult<AuthSession, AppError, PersonaKey> {
  const actions = useSessionActions();
  return useMutation<AuthSession, AppError, PersonaKey>({
    mutationFn: (persona) => actions.loginAsPersona(persona),
  });
}

export function useLogin(): UseMutationResult<AuthSession, AppError, LoginInput> {
  const actions = useSessionActions();
  return useMutation<AuthSession, AppError, LoginInput>({
    mutationFn: (input) => actions.login(input),
  });
}

export function useLogout(): UseMutationResult<NoResult, AppError, NoVariables> {
  const actions = useSessionActions();
  return useMutation<NoResult, AppError>({ mutationFn: () => actions.logout() });
}

export function useSwitchMode(): UseMutationResult<NoResult, AppError, DataMode> {
  const actions = useSessionActions();
  return useMutation<NoResult, AppError, DataMode>({
    mutationFn: (mode) => actions.switchMode(mode),
  });
}
