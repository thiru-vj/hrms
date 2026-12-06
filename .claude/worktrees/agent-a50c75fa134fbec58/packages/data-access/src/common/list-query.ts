import type { IsoDate } from '@hrms/domain';

export const SortDirection = { ASC: 'asc', DESC: 'desc' } as const;
export type SortDirection = (typeof SortDirection)[keyof typeof SortDirection];

export interface SortSpec<F extends string = string> {
  field: F;
  direction: SortDirection;
}

/**
 * Offset pagination + sorting shared by every list (doc 05 §2).
 * `page` is 0-based; `size` defaults to {@link DEFAULT_PAGE_SIZE} and is capped at
 * {@link MAX_PAGE_SIZE}. Sort specs apply in order (first = primary key).
 * Filters live next to these fields in each service's query type.
 */
export interface ListQuery<F extends string = string> {
  page?: number;
  size?: number;
  sort?: readonly SortSpec<F>[];
}

/** Cursor pagination for large append-only lists (audit, notifications). */
export interface CursorQuery {
  /** Opaque cursor from the previous page's `nextCursor`; omit for the first page. */
  cursor?: string | null;
  /** Default {@link DEFAULT_CURSOR_LIMIT}, capped at {@link MAX_PAGE_SIZE}. */
  limit?: number;
}

/** Inclusive calendar-date range. */
export interface DateRange {
  from: IsoDate;
  to: IsoDate;
}

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
export const DEFAULT_CURSOR_LIMIT = 50;

export interface NormalizedListQuery<F extends string = string> {
  page: number;
  size: number;
  sort: SortSpec<F>[];
}

/**
 * Apply defaults and clamps: negative / fractional pages → floor, ≥ 0; size in 1..100.
 * Every adapter must honour these semantics (checked by the conformance kit).
 */
export function normalizeListQuery<F extends string>(
  query: ListQuery<F> = {},
  defaultSort: readonly SortSpec<F>[] = [],
): NormalizedListQuery<F> {
  const page = Number.isFinite(query.page) ? Math.max(0, Math.floor(query.page ?? 0)) : 0;
  const rawSize = Number.isFinite(query.size)
    ? Math.floor(query.size ?? DEFAULT_PAGE_SIZE)
    : DEFAULT_PAGE_SIZE;
  const size = Math.min(MAX_PAGE_SIZE, Math.max(1, rawSize));
  const sort = query.sort && query.sort.length > 0 ? [...query.sort] : [...defaultSort];
  return { page, size, sort };
}

/** `lastName,asc` style (doc 05 §2), for URLs and REST query strings. */
export function formatSort(sort: readonly SortSpec[]): string[] {
  return sort.map((s) => `${s.field},${s.direction}`);
}

/** Parse `field,asc|desc` strings; unknown fields are dropped when `allowed` is given. */
export function parseSort<F extends string>(
  values: readonly string[],
  allowed?: readonly F[],
): SortSpec<F>[] {
  const specs: SortSpec<F>[] = [];
  for (const value of values) {
    const [field = '', dir = 'asc'] = value.split(',');
    const direction = dir.trim().toLowerCase() === 'desc' ? 'desc' : 'asc';
    const name = field.trim();
    if (name === '' || (allowed && !(allowed as readonly string[]).includes(name))) continue;
    specs.push({ field: name as F, direction });
  }
  return specs;
}
