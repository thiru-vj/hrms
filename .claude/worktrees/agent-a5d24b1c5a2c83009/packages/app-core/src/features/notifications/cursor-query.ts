import { toAppError } from '@hrms/data-access';
import type { AppError, CursorPage, HrmsServices } from '@hrms/data-access';
import type { DataMode } from '@hrms/domain';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { InfiniteData, QueryKey, UseInfiniteQueryResult } from '@tanstack/react-query';
import { useServices } from '../../services/ServicesProvider';
import { useDataMode } from '../../session/hooks';

export interface AppCursorQueryOptions<T, TKey extends QueryKey> {
  /** Key for the current mode, without the cursor. */
  queryKey: (mode: DataMode) => TKey;
  /** Fetch one page; `cursor` is `null` for the first page. */
  queryFn: (services: HrmsServices, cursor: string | null) => Promise<CursorPage<T>>;
  enabled?: boolean;
  /** Polling interval in ms (paused while the tab is hidden). */
  refetchInterval?: number | false;
  staleTime?: number;
}

export type AppCursorQueryResult<T> = UseInfiniteQueryResult<
  InfiniteData<CursorPage<T>, string | null>,
  AppError
> & {
  /** Every loaded item, in order. `undefined` until the first page arrives. */
  items: T[] | undefined;
};

/**
 * `useInfiniteQuery` over a cursor-paged port (`CursorPage<T>`), with the mode-prefixed key,
 * the current services and `AppError` errors. "Load more" is `fetchNextPage()`.
 */
export function useAppCursorQuery<T, TKey extends QueryKey>(
  options: AppCursorQueryOptions<T, TKey>,
): AppCursorQueryResult<T> {
  const services = useServices();
  const mode = useDataMode();
  const result = useInfiniteQuery<
    CursorPage<T>,
    AppError,
    InfiniteData<CursorPage<T>, string | null>,
    TKey,
    string | null
  >({
    queryKey: options.queryKey(mode),
    queryFn: async ({ pageParam }) => {
      try {
        return await options.queryFn(services, pageParam);
      } catch (error) {
        throw toAppError(error);
      }
    },
    initialPageParam: null,
    getNextPageParam: (last) => last.nextCursor,
    ...(options.enabled !== undefined ? { enabled: options.enabled } : {}),
    ...(options.refetchInterval !== undefined ? { refetchInterval: options.refetchInterval } : {}),
    ...(options.staleTime !== undefined ? { staleTime: options.staleTime } : {}),
  });
  return Object.assign(result, { items: result.data?.pages.flatMap((page) => page.items) });
}
