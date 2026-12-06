import { describe, expect, it } from 'vitest';
import { formatSort, normalizeListQuery, parseSort } from './list-query';
import { compareSortValues, emptyPage, mapPage, paginate, sortItems } from './page';

describe('normalizeListQuery', () => {
  it.each([
    [{}, { page: 0, size: 20, sort: [] }],
    [
      { page: 2, size: 10 },
      { page: 2, size: 10, sort: [] },
    ],
    [
      { page: -3, size: 0 },
      { page: 0, size: 1, sort: [] },
    ],
    [
      { page: 1.7, size: 500 },
      { page: 1, size: 100, sort: [] },
    ],
    [
      { page: Number.NaN, size: Number.NaN },
      { page: 0, size: 20, sort: [] },
    ],
  ])('%j → %j', (query, expected) => {
    expect(normalizeListQuery(query)).toEqual(expected);
  });

  it('uses the default sort only when none is given', () => {
    const def = [{ field: 'name', direction: 'asc' as const }];
    expect(normalizeListQuery({}, def).sort).toEqual(def);
    expect(normalizeListQuery({ sort: [{ field: 'code', direction: 'desc' }] }, def).sort).toEqual([
      { field: 'code', direction: 'desc' },
    ]);
  });
});

describe('sort strings', () => {
  it('formats and parses `field,dir`', () => {
    expect(
      formatSort([
        { field: 'lastName', direction: 'asc' },
        { field: 'code', direction: 'desc' },
      ]),
    ).toEqual(['lastName,asc', 'code,desc']);
    expect(parseSort(['lastName,DESC', 'code', ',asc', 'hack,asc'], ['lastName', 'code'])).toEqual([
      { field: 'lastName', direction: 'desc' },
      { field: 'code', direction: 'asc' },
    ]);
    expect(parseSort(['any,up'])).toEqual([{ field: 'any', direction: 'asc' }]);
  });
});

interface Row {
  id: string;
  name: string | null;
  n: number;
}
const rows: Row[] = [
  { id: 'a', name: 'item 10', n: 2 },
  { id: 'b', name: 'Item 2', n: 1 },
  { id: 'c', name: null, n: 2 },
  { id: 'd', name: 'apple', n: 1 },
];
const accessors = { name: (r: Row) => r.name, n: (r: Row) => r.n };

describe('sortItems', () => {
  it('sorts case-insensitively with numeric awareness, nulls last both ways', () => {
    expect(
      sortItems(rows, [{ field: 'name', direction: 'asc' }], accessors).map((r) => r.id),
    ).toEqual(['d', 'b', 'a', 'c']);
    expect(
      sortItems(rows, [{ field: 'name', direction: 'desc' }], accessors).map((r) => r.id),
    ).toEqual(['a', 'b', 'd', 'c']);
  });

  it('is stable and multi-key; ignores unknown fields', () => {
    expect(
      sortItems(
        rows,
        [
          { field: 'n', direction: 'desc' },
          { field: 'name', direction: 'asc' },
        ],
        accessors,
      ).map((r) => r.id),
    ).toEqual(['a', 'c', 'd', 'b']);
    expect(sortItems(rows, [{ field: 'n', direction: 'asc' }], accessors).map((r) => r.id)).toEqual(
      ['b', 'd', 'a', 'c'],
    );
    expect(sortItems(rows, [{ field: 'zzz' as 'n', direction: 'asc' }], accessors)).toEqual(rows);
  });

  it('compareSortValues', () => {
    expect(compareSortValues(null, undefined, 'asc')).toBe(0);
    expect(compareSortValues(null, 1, 'desc')).toBe(1);
    expect(compareSortValues(1, null, 'asc')).toBe(-1);
    expect(compareSortValues(false, true, 'asc')).toBe(-1);
    expect(compareSortValues(2, 2, 'desc')).toBe(-0);
  });
});

describe('paginate', () => {
  const many = Array.from({ length: 45 }, (_, i) => ({ id: String(i), name: `n${i}`, n: i }));
  it('slices with real totals', () => {
    const page = paginate(many, { page: 2, size: 20 });
    expect(page.items.map((r) => r.id)).toEqual(['40', '41', '42', '43', '44']);
    expect(page.page).toEqual({ number: 2, size: 20, totalElements: 45, totalPages: 3 });
    expect(paginate(many, { page: 9 }).items).toEqual([]);
  });

  it('sorts before slicing, with a default sort', () => {
    const page = paginate(
      many,
      { size: 2 },
      { accessors: { n: (r) => r.n }, defaultSort: [{ field: 'n', direction: 'desc' }] },
    );
    expect(page.items.map((r) => r.n)).toEqual([44, 43]);
  });

  it('empty and mapped pages', () => {
    expect(emptyPage()).toEqual({
      items: [],
      page: { number: 0, size: 20, totalElements: 0, totalPages: 0 },
    });
    expect(mapPage(paginate([1, 2, 3], { size: 2 }), (x) => x * 10).items).toEqual([10, 20]);
  });
});
