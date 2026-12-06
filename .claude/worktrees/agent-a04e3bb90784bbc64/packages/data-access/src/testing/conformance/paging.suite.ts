import type { PersonaKey } from '@hrms/domain';
import { expect, it } from 'vitest';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '../../common/list-query';
import type { ListQuery } from '../../common/list-query';
import { compareSortValues } from '../../common/page';
import type { Page, SortValue } from '../../common/page';
import type { HrmsServices } from '../../services';
import { defineSuite } from './define';
import type { ConformanceSuite } from './define';

export interface PagingTarget<T, F extends string> {
  /** e.g. `employees.list`. */
  name: string;
  persona: PersonaKey;
  list: (services: HrmsServices, query: ListQuery<F>) => Promise<Page<T>>;
  /** Unique identity of an item. */
  id: (item: T) => string;
  /** A sortable field and how to read it from an item. */
  sort?: { field: F; value: (item: T) => SortValue };
  /** The list must contain at least this many items for the walk test (default 4). */
  minItems?: number;
}

function assertPageShape(page: Page<unknown>, number: number, size: number): void {
  expect(page.page.number).toBe(number);
  expect(page.page.size).toBe(size);
  expect(page.items.length).toBeLessThanOrEqual(size);
  expect(page.page.totalPages).toBe(Math.ceil(page.page.totalElements / size));
}

/**
 * Offset-pagination and sorting semantics (doc 05 §2), identical in every adapter:
 * 0-based pages, default size 20, size capped at 100, pages partition the result set,
 * out-of-range pages are empty with real totals, sort direction is honoured (nulls last).
 */
export function pagingConformance<T, F extends string>(
  target: PagingTarget<T, F>,
): ConformanceSuite {
  const minItems = target.minItems ?? 4;
  return defineSuite(`paging: ${target.name}`, (harness) => {
    const list = async (query: ListQuery<F>): Promise<Page<T>> => {
      await harness.signIn(target.persona);
      return target.list(harness.services(), query);
    };

    it('defaults to page 0 with the default size', async () => {
      assertPageShape(await list({}), 0, DEFAULT_PAGE_SIZE);
    });

    it('caps the page size', async () => {
      const page = await list({ size: MAX_PAGE_SIZE + 50 });
      assertPageShape(page, 0, MAX_PAGE_SIZE);
    });

    it('pages partition the result set without duplicates', async () => {
      const size = 3;
      const first = await list({ page: 0, size });
      const total = first.page.totalElements;
      expect(total).toBeGreaterThanOrEqual(minItems);
      const seen: string[] = first.items.map(target.id);
      for (let n = 1; n < first.page.totalPages; n += 1) {
        const page = await list({ page: n, size });
        assertPageShape(page, n, size);
        expect(page.page.totalElements).toBe(total);
        seen.push(...page.items.map(target.id));
      }
      expect(seen).toHaveLength(total);
      expect(new Set(seen).size).toBe(total);
    });

    it('a page past the end is empty but keeps the totals', async () => {
      const first = await list({ size: 5 });
      const beyond = await list({ page: first.page.totalPages + 2, size: 5 });
      expect(beyond.items).toEqual([]);
      expect(beyond.page.number).toBe(first.page.totalPages + 2);
      expect(beyond.page.totalElements).toBe(first.page.totalElements);
    });

    const sort = target.sort;
    if (sort) {
      for (const direction of ['asc', 'desc'] as const) {
        it(`sorts by ${sort.field} ${direction}`, async () => {
          const page = await list({
            size: MAX_PAGE_SIZE,
            sort: [{ field: sort.field, direction }],
          });
          const values = page.items.map(sort.value);
          for (let i = 1; i < values.length; i += 1) {
            expect(
              compareSortValues(values[i - 1], values[i], direction),
              `item ${i - 1} (${String(values[i - 1])}) must not sort after item ${i} (${String(values[i])})`,
            ).toBeLessThanOrEqual(0);
          }
        });
      }
    }
  });
}
