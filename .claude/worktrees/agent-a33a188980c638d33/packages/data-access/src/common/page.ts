import { normalizeListQuery } from './list-query';
import type { ListQuery, SortSpec } from './list-query';

/** Offset page (doc 05 §2): `{ items, page: { number, size, totalElements, totalPages } }`. */
export interface Page<T> {
  items: T[];
  page: PageInfo;
}

export interface PageInfo {
  /** 0-based page index. */
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/** Cursor page: `nextCursor` is `null` on the last page. */
export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

export function emptyPage<T>(size = 20): Page<T> {
  return { items: [], page: { number: 0, size, totalElements: 0, totalPages: 0 } };
}

/** Map items while keeping page metadata. */
export function mapPage<T, U>(page: Page<T>, fn: (item: T) => U): Page<U> {
  return { items: page.items.map(fn), page: page.page };
}

export type SortValue = string | number | boolean | null | undefined;
/** How to read each sortable field from an item. */
export type SortAccessors<T, F extends string> = Readonly<
  Partial<Record<F, (item: T) => SortValue>>
>;

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

function compareValues(a: string | number | boolean, b: string | number | boolean): number {
  if (typeof a === 'string' && typeof b === 'string') return collator.compare(a, b);
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * The ordering every adapter must use for one sort key: strings case-insensitive with
 * numeric awareness, `null`/`undefined` last in both directions.
 */
export function compareSortValues(
  a: SortValue,
  b: SortValue,
  direction: SortSpec['direction'],
): number {
  if (a == null || b == null) {
    if ((a == null) === (b == null)) return 0;
    return a == null ? 1 : -1;
  }
  const result = compareValues(a, b);
  return direction === 'desc' ? -result : result;
}

/**
 * Stable multi-key sort. Strings compare case-insensitively with numeric awareness;
 * `null`/`undefined` always sort last, in both directions. Unknown fields are ignored.
 */
export function sortItems<T, F extends string>(
  items: readonly T[],
  sort: readonly SortSpec<F>[],
  accessors: SortAccessors<T, F>,
): T[] {
  const keys = sort.flatMap((s) => {
    const read = accessors[s.field];
    return read ? [{ read, direction: s.direction }] : [];
  });
  if (keys.length === 0) return [...items];
  return items
    .map((item, index) => ({ item, index }))
    .sort((x, y) => {
      for (const { read, direction } of keys) {
        const result = compareSortValues(read(x.item), read(y.item), direction);
        if (result !== 0) return result;
      }
      return x.index - y.index;
    })
    .map(({ item }) => item);
}

/**
 * In-memory reference implementation of the list semantics: normalize the query, sort,
 * then slice. A page beyond the end returns no items but the real totals.
 */
export function paginate<T, F extends string>(
  items: readonly T[],
  query: ListQuery<F> = {},
  options: { accessors?: SortAccessors<T, F>; defaultSort?: readonly SortSpec<F>[] } = {},
): Page<T> {
  const { page, size, sort } = normalizeListQuery(query, options.defaultSort);
  const sorted = options.accessors ? sortItems(items, sort, options.accessors) : [...items];
  const totalElements = sorted.length;
  return {
    items: sorted.slice(page * size, page * size + size),
    page: { number: page, size, totalElements, totalPages: Math.ceil(totalElements / size) },
  };
}
