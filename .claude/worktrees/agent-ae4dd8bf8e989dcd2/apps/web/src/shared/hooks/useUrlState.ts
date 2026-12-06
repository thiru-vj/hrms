'use client';

import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  formatSort,
  parseSort,
  type ListQuery,
  type SortSpec,
} from '@hrms/data-access';
import type { Route } from 'next';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';

/*
 * URL format (doc 08 §4: list state lives in the URL):
 *   ?page=2&size=50&sort=lastName,asc&sort=hireDate,desc&q=ada&status=ACTIVE
 * - `page` is 1-based in the URL (what people see and share); `query.page` is 0-based
 *   like the service ports.
 * - Values equal to their default are left out, so a fresh list has a clean URL.
 * - Parameters this hook does not manage (e.g. `?tab=`) are preserved on update.
 */

/** Reserved parameter names. Filters must not reuse them. */
export const LIST_PARAM = { page: 'page', size: 'size', sort: 'sort', q: 'q' } as const;

/** Page sizes offered by the DataTable. */
export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

/**
 * One filter's URL contract. `V` is its value type; `D` is the default (`undefined`: the
 * filter is off unless the URL sets it). Build with {@link textFilter} / {@link enumFilter}.
 */
export interface FilterDef<V extends string = string, D extends V | undefined = V | undefined> {
  /** Allowed values (enum filter). Unknown URL values fall back to the default. */
  readonly options: readonly V[] | undefined;
  readonly defaultValue: D;
}

/** Free-text / id filter (e.g. `departmentId`). */
export function textFilter(): FilterDef<string, undefined>;
export function textFilter(defaultValue: string): FilterDef<string, string>;
export function textFilter(defaultValue?: string): FilterDef<string, string | undefined> {
  return { options: undefined, defaultValue };
}

/** Enum filter: only `options` are accepted from the URL. */
export function enumFilter<const V extends string>(options: readonly V[]): FilterDef<V, undefined>;
export function enumFilter<const V extends string>(
  options: readonly V[],
  defaultValue: V,
): FilterDef<V, V>;
export function enumFilter<const V extends string>(
  options: readonly V[],
  defaultValue?: V,
): FilterDef<V, V | undefined> {
  return { options, defaultValue };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any filter def shape
export type FilterDefs = Readonly<Record<string, FilterDef<any, any>>>;

/** A list with search only (no other filters). */
// eslint-disable-next-line @typescript-eslint/no-generated-empty-object-type -- deliberately no keys
export type NoFilters = Record<never, never>;

type FilterValueOf<F> =
  F extends FilterDef<infer V, infer D> ? (undefined extends D ? V | undefined : V) : never;

/** Parsed filter values: `q` (search, `''` when empty) plus one entry per filter def. */
export type FilterValues<F extends FilterDefs> = { q: string } & {
  -readonly [K in keyof F]: FilterValueOf<F[K]>;
};

/** Defaults and allow-lists for one list page. Define it at module scope (stable identity). */
export interface ListQueryConfig<S extends string = string, F extends FilterDefs = FilterDefs> {
  /** Default {@link DEFAULT_PAGE_SIZE}. */
  defaultSize?: number;
  defaultSort?: readonly SortSpec<S>[];
  /** Sort fields accepted from the URL; others are dropped. Omit to accept any field. */
  sortFields?: readonly S[];
  filters?: F;
}

/** The ListQuery part, normalized (0-based page). Spread it into the service query. */
export interface ListQueryValue<S extends string = string> {
  page: number;
  size: number;
  sort: SortSpec<S>[];
}

export interface ListQueryState<S extends string = string, F extends FilterDefs = FilterDefs> {
  query: ListQueryValue<S>;
  filters: FilterValues<F>;
}

interface SearchParamsLike {
  get(name: string): string | null;
  getAll(name: string): string[];
}

function parsePositiveInt(raw: string | null): number | undefined {
  if (raw === null || !/^\d+$/.test(raw.trim())) return undefined;
  const value = Number.parseInt(raw, 10);
  return Number.isSafeInteger(value) ? value : undefined;
}

function sameSort(a: readonly SortSpec[], b: readonly SortSpec[]): boolean {
  return (
    a.length === b.length &&
    a.every((s, i) => s.field === b[i]?.field && s.direction === b[i].direction)
  );
}

function defaultSizeOf(config: ListQueryConfig): number {
  return config.defaultSize ?? DEFAULT_PAGE_SIZE;
}

/** Parse URL search params into list state. Invalid values fall back to defaults. */
export function parseListQueryState<S extends string, F extends FilterDefs = NoFilters>(
  params: SearchParamsLike,
  config: ListQueryConfig<S, F> = {},
): ListQueryState<S, F> {
  const pageNumber = parsePositiveInt(params.get(LIST_PARAM.page));
  const size = parsePositiveInt(params.get(LIST_PARAM.size));
  const sortValues = params.getAll(LIST_PARAM.sort);
  const sort = sortValues.length > 0 ? parseSort<S>(sortValues, config.sortFields) : [];

  const filters: Record<string, string | undefined> = {
    q: params.get(LIST_PARAM.q)?.trim() ?? '',
  };
  for (const [key, def] of Object.entries(config.filters ?? {})) {
    const raw = params.get(key) ?? undefined;
    const allowed = raw !== undefined && raw !== '' && (!def.options || def.options.includes(raw));
    filters[key] = allowed ? raw : (def.defaultValue as string | undefined);
  }

  return {
    query: {
      page: pageNumber !== undefined && pageNumber >= 1 ? pageNumber - 1 : 0,
      size:
        size !== undefined && size >= 1
          ? Math.min(size, MAX_PAGE_SIZE)
          : defaultSizeOf(config as ListQueryConfig),
      sort: sort.length > 0 ? sort : [...(config.defaultSort ?? [])],
    },
    filters: filters as FilterValues<F>,
  };
}

/**
 * Serialize list state into the managed params (defaults omitted). `base` keeps
 * parameters this hook does not manage.
 */
export function serializeListQueryState<S extends string, F extends FilterDefs>(
  state: ListQueryState<S, F>,
  config: ListQueryConfig<S, F> = {},
  base?: URLSearchParams | string,
): URLSearchParams {
  const params = new URLSearchParams(base);
  const managed = [...Object.values(LIST_PARAM), ...Object.keys(config.filters ?? {})];
  for (const key of managed) params.delete(key);

  const filterValues = state.filters as Record<string, string | undefined>;
  const q = filterValues.q?.trim() ?? '';
  if (q !== '') params.set(LIST_PARAM.q, q);
  for (const [key, def] of Object.entries(config.filters ?? {})) {
    const value = filterValues[key];
    if (value !== undefined && value !== '' && value !== def.defaultValue) params.set(key, value);
  }

  const { page, size, sort } = state.query;
  if (page > 0) params.set(LIST_PARAM.page, String(page + 1));
  if (size !== defaultSizeOf(config as ListQueryConfig)) {
    params.set(LIST_PARAM.size, String(size));
  }
  if (!sameSort(sort, config.defaultSort ?? [])) {
    for (const value of formatSort(sort)) params.append(LIST_PARAM.sort, value);
  }
  return params;
}

/** Number of filters (including `q`) that differ from their defaults. */
export function countActiveFilters<F extends FilterDefs>(
  filters: FilterValues<F>,
  config: ListQueryConfig<string, F> = {},
): number {
  const values = filters as Record<string, string | undefined>;
  let count = values.q ? 1 : 0;
  for (const [key, def] of Object.entries(config.filters ?? {})) {
    const value = values[key];
    if (value !== undefined && value !== '' && value !== def.defaultValue) count += 1;
  }
  return count;
}

type FilterKey<F extends FilterDefs> = 'q' | Extract<keyof F, string>;
type FilterInput<F extends FilterDefs, K extends FilterKey<F>> =
  FilterValues<F>[K] | null | undefined;

export interface ListQueryStateResult<S extends string, F extends FilterDefs> {
  /** Page / size / sort for the service call (0-based page). */
  query: ListQueryValue<S>;
  /** `q` plus every configured filter. */
  filters: FilterValues<F>;
  /** Filters (including `q`) that differ from their defaults; for "Clear filters (n)". */
  activeFilterCount: number;
  /** Change page / size / sort. Does not reset the page by itself. */
  setQuery: (patch: ListQuery<S>) => void;
  /** Set one filter (`null` / `undefined` / `''` → default). Resets to the first page. */
  setFilter: <K extends FilterKey<F>>(key: K, value: FilterInput<F, K>) => void;
  /** Set several filters at once. Resets to the first page. */
  setFilters: (patch: { [K in FilterKey<F>]?: FilterInput<F, K> }) => void;
  /** Clear `q` and every filter, back to the first page. Keeps size and sort. */
  reset: () => void;
}

/**
 * Typed list state (page / size / sort / q / filters) stored in the URL search params.
 * Updates use `router.replace` without scrolling, so Back leaves the list instead of
 * stepping through every filter change.
 *
 * @example
 * const LIST_CONFIG = {
 *   defaultSort: [{ field: 'lastName', direction: 'asc' }],
 *   sortFields: ['lastName', 'hireDate'],
 *   filters: { status: enumFilter(['ACTIVE', 'INACTIVE']), departmentId: textFilter() },
 * } satisfies ListQueryConfig<'lastName' | 'hireDate'>;
 * const { query, filters, setQuery, setFilter } = useListQueryState(LIST_CONFIG);
 */
export function useListQueryState<S extends string, F extends FilterDefs = NoFilters>(
  config: ListQueryConfig<S, F> = {},
): ListQueryStateResult<S, F> {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  const state = useMemo(
    () => parseListQueryState(new URLSearchParams(search), config),
    [search, config],
  );

  const commit = useCallback(
    (next: ListQueryState<S, F>) => {
      const params = serializeListQueryState(next, config, search);
      const qs = params.toString();
      if (qs === search) return;
      router.replace((qs ? `${pathname}?${qs}` : pathname) as Route, { scroll: false });
    },
    [config, pathname, router, search],
  );

  const setQuery = useCallback(
    (patch: ListQuery<S>) => {
      commit({
        filters: state.filters,
        query: {
          page: patch.page ?? state.query.page,
          size: patch.size ?? state.query.size,
          sort: patch.sort ? [...patch.sort] : state.query.sort,
        },
      });
    },
    [commit, state],
  );

  const setFilters = useCallback(
    (patch: { [K in FilterKey<F>]?: FilterInput<F, K> }) => {
      const filters: Record<string, string | undefined> = { ...state.filters };
      const defs = (config.filters ?? {}) as FilterDefs;
      for (const [key, value] of Object.entries(patch) as [string, string | null | undefined][]) {
        if (key === 'q') {
          filters.q = value?.trim() ?? '';
        } else {
          filters[key] =
            value === null || value === undefined || value === ''
              ? (defs[key]?.defaultValue as string | undefined)
              : value;
        }
      }
      commit({ filters: filters as FilterValues<F>, query: { ...state.query, page: 0 } });
    },
    [commit, config.filters, state],
  );

  const setFilter = useCallback(
    <K extends FilterKey<F>>(key: K, value: FilterInput<F, K>) => {
      setFilters({ [key]: value } as { [P in FilterKey<F>]?: FilterInput<F, P> });
    },
    [setFilters],
  );

  const reset = useCallback(() => {
    const cleared = parseListQueryState<S, F>(new URLSearchParams(), config);
    commit({ filters: cleared.filters, query: { ...state.query, page: 0 } });
  }, [commit, config, state.query]);

  return {
    query: state.query,
    filters: state.filters,
    activeFilterCount: countActiveFilters(state.filters, config),
    setQuery,
    setFilter,
    setFilters,
    reset,
  };
}
