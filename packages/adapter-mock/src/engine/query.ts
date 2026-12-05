import { DEFAULT_CURSOR_LIMIT, MAX_PAGE_SIZE, paginate } from '@hrms/data-access';
import type {
  CursorPage,
  CursorQuery,
  ListQuery,
  Page,
  SortAccessors,
  SortSpec,
} from '@hrms/data-access';

/** A row filter; `null` entries (from {@link eq} with no expected value) are skipped. */
export type Filter<T> = ((item: T) => boolean) | null;

export interface SearchSpec<T> {
  /** The raw `q` from the query; blank → no text filter. */
  q: string | null | undefined;
  /** Values searched case-insensitively (substring match on any of them). */
  fields: (item: T) => readonly (string | null | undefined)[];
}

export interface ListOptions<T, F extends string> {
  search?: SearchSpec<T>;
  filters?: readonly Filter<T>[];
  /** How to read each sortable field. Unknown sort fields are ignored. */
  accessors?: SortAccessors<T, F>;
  /** Used when the query has no sort. */
  defaultSort?: readonly SortSpec<F>[];
}

function normalizeText(value: string): string {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/** Case- and accent-insensitive substring match of `q` against any of `values`. */
export function matchesSearch(
  q: string | null | undefined,
  values: readonly (string | null | undefined)[],
): boolean {
  const needle = normalizeText(q ?? '');
  if (needle === '') return true;
  return values.some((v) => v != null && normalizeText(v).includes(needle));
}

/**
 * Equality filter that is skipped when `expected` is `undefined` (an unset query field):
 * `eq((e) => e.department?.id, query.departmentId)`.
 */
export function eq<T, V>(read: (item: T) => V, expected: V | undefined): Filter<T> {
  return expected === undefined ? null : (item) => read(item) === expected;
}

/** Membership filter, skipped when `allowed` is `undefined`. */
export function oneOf<T, V>(read: (item: T) => V, allowed: readonly V[] | undefined): Filter<T> {
  return allowed === undefined ? null : (item) => allowed.includes(read(item));
}

/** Apply search + filters (no sorting or paging). */
export function filterItems<T>(
  items: readonly T[],
  options: { search?: SearchSpec<T>; filters?: readonly Filter<T>[] },
): T[] {
  const filters = (options.filters ?? []).filter((f): f is (item: T) => boolean => f !== null);
  const search = options.search;
  return items.filter(
    (item) =>
      (!search || matchesSearch(search.q, search.fields(item))) && filters.every((f) => f(item)),
  );
}

/**
 * The full `ListQuery` pipeline every mock list uses: search → filters → sort → page,
 * with the exact semantics of `@hrms/data-access` `paginate` (0-based pages, default size
 * 20, max 100, stable multi-key sort, nulls last, out-of-range pages empty with totals).
 */
export function listItems<T, F extends string>(
  items: readonly T[],
  query: ListQuery<F> = {},
  options: ListOptions<T, F> = {},
): Page<T> {
  const filtered = filterItems(items, options);
  return paginate(filtered, query, {
    ...(options.accessors ? { accessors: options.accessors } : {}),
    ...(options.defaultSort ? { defaultSort: options.defaultSort } : {}),
  });
}

/**
 * Cursor pagination over an already ordered list (audit, notifications). The cursor is an
 * opaque offset; a malformed cursor restarts from the beginning.
 */
export function cursorPaginate<T>(items: readonly T[], query: CursorQuery = {}): CursorPage<T> {
  const rawLimit = Number.isFinite(query.limit)
    ? Math.floor(query.limit ?? DEFAULT_CURSOR_LIMIT)
    : DEFAULT_CURSOR_LIMIT;
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, rawLimit));
  const match = /^o(\d+)$/.exec(query.cursor ?? '');
  const offset = match ? Number(match[1]) : 0;
  const end = offset + limit;
  return {
    items: items.slice(offset, end),
    nextCursor: end < items.length ? `o${end}` : null,
  };
}
