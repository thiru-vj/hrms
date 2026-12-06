import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  countActiveFilters,
  enumFilter,
  parseListQueryState,
  serializeListQueryState,
  textFilter,
  useListQueryState,
  type ListQueryConfig,
} from './useUrlState';

const navigation = vi.hoisted(() => ({
  search: '',
  pathname: '/employees',
  replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: navigation.replace, push: vi.fn() }),
  usePathname: () => navigation.pathname,
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

type SortField = 'lastName' | 'hireDate';

const CONFIG = {
  defaultSort: [{ field: 'lastName', direction: 'asc' }],
  sortFields: ['lastName', 'hireDate'],
  filters: {
    status: enumFilter(['ACTIVE', 'INACTIVE']),
    type: enumFilter(['FULL_TIME', 'CONTRACT'], 'FULL_TIME'),
    departmentId: textFilter(),
  },
} satisfies ListQueryConfig<SortField>;

describe('parseListQueryState / serializeListQueryState', () => {
  it('applies defaults to an empty URL', () => {
    const state = parseListQueryState(new URLSearchParams(), CONFIG);
    expect(state.query).toEqual({
      page: 0,
      size: 20,
      sort: [{ field: 'lastName', direction: 'asc' }],
    });
    expect(state.filters).toEqual({
      q: '',
      status: undefined,
      type: 'FULL_TIME',
      departmentId: undefined,
    });
    expect(serializeListQueryState(state, CONFIG).toString()).toBe('');
  });

  it('round-trips page, size, sort, q and filters', () => {
    const url =
      'q=ada&status=ACTIVE&type=CONTRACT&departmentId=dep-1&page=3&size=50&sort=hireDate%2Cdesc';
    const state = parseListQueryState(new URLSearchParams(url), CONFIG);
    expect(state.query).toEqual({
      page: 2,
      size: 50,
      sort: [{ field: 'hireDate', direction: 'desc' }],
    });
    expect(state.filters).toEqual({
      q: 'ada',
      status: 'ACTIVE',
      type: 'CONTRACT',
      departmentId: 'dep-1',
    });
    const serialized = serializeListQueryState(state, CONFIG);
    expect(parseListQueryState(serialized, CONFIG)).toEqual(state);
    expect(serialized.getAll('sort')).toEqual(['hireDate,desc']);
    expect(serialized.get('page')).toBe('3');
  });

  it('drops invalid values and unknown sort fields', () => {
    const state = parseListQueryState(
      new URLSearchParams('page=-1&size=abc&sort=password,asc&status=DELETED'),
      CONFIG,
    );
    expect(state.query).toEqual({
      page: 0,
      size: 20,
      sort: [{ field: 'lastName', direction: 'asc' }],
    });
    expect(state.filters.status).toBeUndefined();
  });

  it('caps the page size and keeps unmanaged params', () => {
    const state = parseListQueryState(new URLSearchParams('size=500'), CONFIG);
    expect(state.query.size).toBe(100);
    const params = serializeListQueryState(state, CONFIG, 'tab=team&page=4');
    expect(params.get('tab')).toBe('team');
    expect(params.get('page')).toBeNull();
  });

  it('counts active filters', () => {
    const state = parseListQueryState(
      new URLSearchParams('q=x&status=ACTIVE&type=FULL_TIME'),
      CONFIG,
    );
    expect(countActiveFilters(state.filters, CONFIG)).toBe(2);
  });
});

describe('useListQueryState', () => {
  beforeEach(() => {
    navigation.search = '';
    navigation.replace.mockClear();
  });

  function lastUrl(): string {
    const call = navigation.replace.mock.lastCall as [string, { scroll: boolean }] | undefined;
    expect(call?.[1]).toEqual({ scroll: false });
    return call?.[0] ?? '';
  }

  it('resets the page when a filter changes', () => {
    navigation.search = 'page=4&size=50&tab=all';
    const { result } = renderHook(() => useListQueryState(CONFIG));
    expect(result.current.query.page).toBe(3);

    act(() => {
      result.current.setFilter('status', 'INACTIVE');
    });
    expect(lastUrl()).toBe('/employees?tab=all&status=INACTIVE&size=50');
  });

  it('updates page and sort through setQuery without touching filters', () => {
    navigation.search = 'q=ada';
    const { result } = renderHook(() => useListQueryState(CONFIG));

    act(() => {
      result.current.setQuery({ page: 1, sort: [{ field: 'hireDate', direction: 'desc' }] });
    });
    expect(lastUrl()).toBe('/employees?q=ada&page=2&sort=hireDate%2Cdesc');
  });

  it('reset clears q and filters but keeps size', () => {
    navigation.search = 'q=ada&status=ACTIVE&size=10&page=2';
    const { result } = renderHook(() => useListQueryState(CONFIG));
    expect(result.current.activeFilterCount).toBe(2);

    act(() => {
      result.current.reset();
    });
    expect(lastUrl()).toBe('/employees?size=10');
  });

  it('clearing a filter with null restores its default', () => {
    navigation.search = 'type=CONTRACT';
    const { result } = renderHook(() => useListQueryState(CONFIG));

    act(() => {
      result.current.setFilters({ type: null, q: '  grace ' });
    });
    expect(lastUrl()).toBe('/employees?q=grace');
  });
});
