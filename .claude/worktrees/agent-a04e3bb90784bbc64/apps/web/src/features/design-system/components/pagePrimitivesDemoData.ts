import { AppError, paginate, type ListQuery, type Page } from '@hrms/data-access';
import { addDays, isDateWithin, sleep } from '@hrms/shared-utils';

/*
 * Gallery-only sample rows and a fake "service". Generated here on purpose: UI code may
 * not import @hrms/mock-data (doc 11 §2). Real pages call an app-core query instead.
 */

export const DEMO_STATUSES = ['ACTIVE', 'ON_LEAVE', 'INACTIVE'] as const;
export type DemoStatus = (typeof DEMO_STATUSES)[number];

export const DEMO_DEPARTMENTS = ['Engineering', 'Finance', 'People', 'Sales', 'Support'] as const;

export type DemoSortField = 'name' | 'code' | 'department' | 'status' | 'hireDate';

export interface DemoEmployee {
  id: string;
  code: string;
  name: string;
  email: string;
  department: string;
  status: DemoStatus;
  hireDate: string;
}

const FIRST = [
  'Ada',
  'Alan',
  'Grace',
  'Katherine',
  'Linus',
  'Margaret',
  'Tim',
  'Barbara',
  'Edsger',
  'Frances',
  'Donald',
  'Radia',
] as const;
const LAST = [
  'Lovelace',
  'Turing',
  'Hopper',
  'Johnson',
  'Torvalds',
  'Hamilton',
  'Berners-Lee',
  'Liskov',
  'Dijkstra',
  'Allen',
  'Knuth',
  'Perlman',
] as const;

function pick<T>(list: readonly T[], index: number): T {
  return list[index % list.length] as T;
}

export const DEMO_EMPLOYEES: readonly DemoEmployee[] = Array.from({ length: 137 }, (_, i) => {
  const first = pick(FIRST, i);
  const last = pick(LAST, i * 7 + Math.floor(i / 12));
  const status: DemoStatus = i % 11 === 0 ? 'INACTIVE' : i % 7 === 0 ? 'ON_LEAVE' : 'ACTIVE';
  return {
    id: `demo-${i + 1}`,
    code: `EMP-${String(i + 1).padStart(5, '0')}`,
    name: `${first} ${last}`,
    email: `${first}.${last}${i + 1}@example.test`.toLowerCase(),
    department: pick(DEMO_DEPARTMENTS, i * 7),
    status,
    hireDate: addDays('2018-01-01', (i * 37) % 2500),
  };
});

export type DemoMode = 'normal' | 'slow' | 'empty' | 'error';

export interface DemoListQuery extends ListQuery<DemoSortField> {
  q: string;
  status: DemoStatus | undefined;
  department: string | undefined;
  hiredFrom: string | undefined;
  hiredTo: string | undefined;
}

/** Filter, sort and page like an adapter would (using the data-access `paginate` reference). */
export async function listDemoEmployees(
  query: DemoListQuery,
  mode: DemoMode,
): Promise<Page<DemoEmployee>> {
  await sleep(mode === 'slow' ? 1500 : 350);
  if (mode === 'error') {
    throw AppError.of('SERVICE_UNAVAILABLE', undefined, { correlationId: 'demo-7f3a91c2' });
  }
  const q = query.q.toLowerCase();
  const rows =
    mode === 'empty'
      ? []
      : DEMO_EMPLOYEES.filter(
          (e) =>
            (q === '' || e.name.toLowerCase().includes(q) || e.code.toLowerCase().includes(q)) &&
            (!query.status || e.status === query.status) &&
            (!query.department || e.department === query.department) &&
            (!query.hiredFrom ||
              isDateWithin(e.hireDate, query.hiredFrom, query.hiredTo ?? query.hiredFrom)),
        );
  return paginate(rows, query, {
    accessors: {
      name: (e) => e.name,
      code: (e) => e.code,
      department: (e) => e.department,
      status: (e) => e.status,
      hireDate: (e) => e.hireDate,
    },
    defaultSort: [{ field: 'name', direction: 'asc' }],
  });
}
