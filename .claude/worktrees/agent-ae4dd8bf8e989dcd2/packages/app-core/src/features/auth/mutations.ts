import { AppError, toAppError } from '@hrms/data-access';
import type {
  AuthService,
  ForgotPasswordInput,
  LoginInput,
  ResetPasswordInput,
} from '@hrms/data-access';
import type { AuthSession, DataMode, PersonaKey } from '@hrms/domain';
import { useMutation } from '@tanstack/react-query';
import type { UseMutationResult } from '@tanstack/react-query';
import type { NoResult, NoVariables } from '../../query/hooks';
import { useServicesState } from '../../services/ServicesProvider';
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

/**
 * An auth call that works on the public pages, where the services may have failed to build
 * (live backend unreachable): it rejects with the build error instead of throwing on render.
 */
function useAuthCall<TVariables>(
  call: (auth: AuthService, variables: TVariables) => Promise<void>,
): UseMutationResult<NoResult, AppError, TVariables> {
  const { services, error } = useServicesState();
  return useMutation<NoResult, AppError, TVariables>({
    mutationFn: async (variables) => {
      if (!services) throw error ?? new AppError('server', 'MODE_NOT_AVAILABLE');
      try {
        await call(services.auth, variables);
      } catch (cause) {
        throw toAppError(cause);
      }
    },
  });
}

/** `POST /auth/password/forgot`. Demo mode rejects with `NOT_SUPPORTED_IN_MODE`. */
export function useForgotPassword(): UseMutationResult<NoResult, AppError, ForgotPasswordInput> {
  return useAuthCall<ForgotPasswordInput>((auth, input) => auth.forgotPassword(input));
}

/** `POST /auth/password/reset`. Demo mode rejects with `NOT_SUPPORTED_IN_MODE`. */
export function useResetPassword(): UseMutationResult<NoResult, AppError, ResetPasswordInput> {
  return useAuthCall<ResetPasswordInput>((auth, input) => auth.resetPassword(input));
}
