import type { EmployeeSortField } from '@hrms/data-access';
import {
  CORE_SUITES,
  appErrorConformance,
  defineConformanceSuite,
  pagingConformance,
} from '@hrms/data-access/testing';
import type { EmployeeSummary } from '@hrms/domain';
import { getMockAdapterHandle } from './create-mock-services';
import { listItems } from './engine/query';
import { toEmployeeSummary } from './engine/views';
import { createTestMockAdapter } from './testing';

/**
 * The shared adapter conformance kit (doc 11 §4) against the mock adapter.
 * Feature batches append their suites here (e.g. `pagingConformance` for `employees.list`
 * once B13 implements it, and `appErrorConformance` probes for their forbidden cases).
 */
defineConformanceSuite('adapter-mock', async () => (await createTestMockAdapter()).services, {
  suites: [
    ...CORE_SUITES,
    appErrorConformance([
      {
        name: 'unimplemented method → NOT_IMPLEMENTED_IN_DEMO',
        persona: 'admin',
        run: (s) => s.reports.exportCsv('HEADCOUNT' as never, {} as never),
        kind: 'server',
        code: 'NOT_IMPLEMENTED_IN_DEMO',
      },
      {
        name: 'audit.list as Staff → forbidden',
        persona: 'staff',
        run: (s) => s.audit.list({}),
        kind: 'forbidden',
        code: 'FORBIDDEN',
      },
      {
        name: 'audit.list as Manager → forbidden',
        persona: 'manager',
        run: (s) => s.audit.list({}),
        kind: 'forbidden',
        code: 'FORBIDDEN',
      },
      {
        name: "another user's notification → not_found",
        persona: 'staff',
        run: (s) => s.notifications.markRead('ntf-not-mine' as never),
        kind: 'not_found',
        code: 'NOT_FOUND',
      },
      {
        name: 'password login → NOT_SUPPORTED_IN_MODE',
        run: (s) => s.auth.login({ workspace: 'lumen-works', email: 'a@b.c', password: 'x' }),
        kind: 'server',
        code: 'NOT_SUPPORTED_IN_MODE',
      },
      // Group C (B18/B19): attendance + corrections
      {
        name: 'staff opens team attendance → forbidden',
        persona: 'staff',
        run: (s) => s.attendance.team({ date: '2026-12-07' }),
        kind: 'forbidden',
        code: 'FORBIDDEN',
      },
      {
        name: 'manager opens organization attendance → forbidden',
        persona: 'manager',
        run: (s) => s.attendance.organization({ date: '2026-12-07' }),
        kind: 'forbidden',
        code: 'FORBIDDEN',
      },
      {
        name: 'check-out without check-in → NOT_CHECKED_IN',
        persona: 'staff',
        run: (s) => s.attendance.checkOut(),
        kind: 'conflict',
        code: 'NOT_CHECKED_IN',
      },
      {
        name: 'staff opens the correction review queue → forbidden',
        persona: 'staff',
        run: (s) => s.corrections.list({ scope: 'review' }),
        kind: 'forbidden',
        code: 'FORBIDDEN',
      },
    ]),
    /*
     * No list service is implemented in B08, so the paging suite runs against the engine's
     * `listItems` pipeline over the DB (the exact helper every mock list uses), behind the
     * same session check. Replace with `s.employees.list(q)` in B13.
     */
    pagingConformance<EmployeeSummary, EmployeeSortField>({
      name: 'engine listItems (employees)',
      persona: 'admin',
      list: async (s, q) => {
        await s.me.get(); // must be signed in, like a real list
        const handle = getMockAdapterHandle(s);
        if (!handle) throw new Error('not a mock adapter');
        return listItems(handle.db.get('employees').map(toEmployeeSummary), q, {
          accessors: { lastName: (e) => e.lastName, employeeCode: (e) => e.employeeCode },
        });
      },
      id: (e) => e.id,
      sort: { field: 'lastName', value: (e) => e.lastName },
    }),
  ],
});
