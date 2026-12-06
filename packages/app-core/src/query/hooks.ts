import { toAppError } from '@hrms/data-access';
import type { AppError, HrmsServices } from '@hrms/data-access';
import type { DataMode } from '@hrms/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  QueryKey,
  UseMutationOptions,
  UseMutationResult,
  UseQueryOptions,
  UseQueryResult,
} from '@tanstack/react-query';
import { useServices } from '../services/ServicesProvider';
import { useDataMode } from '../session/hooks';

export interface AppQueryOptions<TData, TKey extends QueryKey> extends Omit<
  UseQueryOptions<TData, AppError, TData, TKey>,
  'queryKey' | 'queryFn'
> {
  /** Key for the current mode, e.g. `(mode) => employeeKeys.list(mode, params)`. */
  queryKey: (mode: DataMode) => TKey;
  queryFn: (services: HrmsServices) => Promise<TData>;
}

/**
 * `useQuery` with the mode-prefixed key, the current services and errors typed as
 * `AppError`. Every feature query should use it.
 */
export function useAppQuery<TData, TKey extends QueryKey>(
  options: AppQueryOptions<TData, TKey>,
): UseQueryResult<TData, AppError> {
  const services = useServices();
  const mode = useDataMode();
  const { queryKey, queryFn, ...rest } = options;
  return useQuery<TData, AppError, TData, TKey>({
    ...rest,
    queryKey: queryKey(mode),
    queryFn: async () => {
      try {
        return await queryFn(services);
      } catch (error) {
        throw toAppError(error);
      }
    },
  });
}

export interface InvalidationContext<TData, TVariables> {
  mode: DataMode;
  data: TData;
  variables: TVariables;
}

export interface AppMutationOptions<TData, TVariables, TOnMutate = unknown> extends Omit<
  UseMutationOptions<TData, AppError, TVariables, TOnMutate>,
  'mutationFn'
> {
  mutationFn: (services: HrmsServices, variables: TVariables) => Promise<TData>;
  /**
   * Key **prefixes** to invalidate after success (awaited before `onSuccess`), e.g.
   * `({ mode }) => [employeeKeys.all(mode), dashboardKeys.all(mode)]`.
   */
  invalidate?: (context: InvalidationContext<TData, TVariables>) => readonly QueryKey[];
}

/**
 * React Query models "no variables" and "no result" as `void`; these aliases keep that in
 * one place (the lint rule allows `void` only as a return type).
 */
// eslint-disable-next-line @typescript-eslint/no-invalid-void-type
export type NoVariables = void;
// eslint-disable-next-line @typescript-eslint/no-invalid-void-type
export type NoResult = void;

/** `useMutation` with the current services, `AppError` errors and prefix invalidation. */
export function useAppMutation<TData, TVariables = NoVariables, TOnMutate = unknown>(
  options: AppMutationOptions<TData, TVariables, TOnMutate>,
): UseMutationResult<TData, AppError, TVariables, TOnMutate> {
  const services = useServices();
  const mode = useDataMode();
  const queryClient = useQueryClient();
  const { mutationFn, invalidate, onSuccess, ...rest } = options;
  return useMutation<TData, AppError, TVariables, TOnMutate>({
    ...rest,
    mutationFn: async (variables) => {
      try {
        return await mutationFn(services, variables);
      } catch (error) {
        throw toAppError(error);
      }
    },
    onSuccess: async (...args) => {
      const [data, variables] = args;
      const keys = invalidate?.({ mode, data, variables }) ?? [];
      await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      await onSuccess?.(...args);
    },
  });
}
