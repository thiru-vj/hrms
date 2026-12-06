import { isAppError } from '@hrms/data-access';
import type { AppErrorKind } from '@hrms/data-access';
import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import type { QueryClientConfig } from '@tanstack/react-query';

/** Errors that will not change on retry (4xx family). */
export const NON_RETRYABLE_KINDS: ReadonlySet<AppErrorKind> = new Set<AppErrorKind>([
  'validation',
  'unauthenticated',
  'forbidden',
  'not_found',
  'conflict',
]);

/** Retries after the first failure for transient errors (network, server, …). */
export const MAX_QUERY_RETRIES = 2;

/** React Query `retry` policy: never retry 4xx-like AppErrors, retry the rest twice. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (isAppError(error) && NON_RETRYABLE_KINDS.has(error.kind)) return false;
  return failureCount < MAX_QUERY_RETRIES;
}

export type UnauthenticatedHandler = () => void;

const handlers = new WeakMap<QueryClient, Set<UnauthenticatedHandler>>();

/**
 * Register what happens when any query or mutation fails with `unauthenticated`
 * (`ServicesProvider` registers "end the session locally"). Returns an unregister function.
 */
export function onUnauthenticated(
  client: QueryClient,
  handler: UnauthenticatedHandler,
): () => void {
  let set = handlers.get(client);
  if (!set) {
    set = new Set();
    handlers.set(client, set);
  }
  set.add(handler);
  return () => {
    set.delete(handler);
  };
}

export interface CreateQueryClientOptions {
  /** Extra handler for `unauthenticated` errors (in addition to registered ones). */
  onUnauthenticated?: UnauthenticatedHandler;
  /** Merged over the defaults. */
  config?: QueryClientConfig;
}

/**
 * The app's QueryClient: AppError-aware retries, no automatic mutation retries, a short
 * stale time, and a global `unauthenticated` → logout hook.
 */
export function createQueryClient(options: CreateQueryClientOptions = {}): QueryClient {
  let client: QueryClient | null = null;
  const handleError = (error: unknown): void => {
    if (!isAppError(error) || error.kind !== 'unauthenticated' || !client) return;
    options.onUnauthenticated?.();
    for (const handler of handlers.get(client) ?? []) handler();
  };
  const config = options.config ?? {};
  client = new QueryClient({
    ...config,
    queryCache: config.queryCache ?? new QueryCache({ onError: handleError }),
    mutationCache: config.mutationCache ?? new MutationCache({ onError: handleError }),
    defaultOptions: {
      ...config.defaultOptions,
      queries: {
        retry: shouldRetry,
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        ...config.defaultOptions?.queries,
      },
      mutations: {
        retry: false,
        ...config.defaultOptions?.mutations,
      },
    },
  });
  return client;
}
