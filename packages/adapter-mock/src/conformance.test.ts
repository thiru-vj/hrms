import type { EmployeeSortField } from '@hrms/data-access';
import {
  CORE_SUITES,
  appErrorConformance,
  defineConformanceSuite,
  pagingConformance,
} from '@hrms/data-access/testing';
import type { EmployeeSummary, LeaveRequestId } from '@hrms/domain';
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
        run: (s) => s.audit.list({}),
        kind: 'server',
        code: 'NOT_IMPLEMENTED_IN_DEMO',
      },
      {
        name: 'password login → NOT_SUPPORTED_IN_MODE',
        run: (s) => s.auth.login({ workspace: 'lumen-works', email: 'a@b.c', password: 'x' }),
        kind: 'server',
        code: 'NOT_SUPPORTED_IN_MODE',
      },
      // Group D (B20–B22)
      {
        name: 'staff approval queue → FORBIDDEN',
        persona: 'staff',
        run: (s) => s.approvals.pending({}),
        kind: 'forbidden',
        code: 'FORBIDDEN',
      },
      {
        name: 'manager org leave calendar → FORBIDDEN',
        persona: 'manager',
        run: (s) => s.leave.calendar({ from: '2026-12-01', to: '2026-12-31', scope: 'org' }),
        kind: 'forbidden',
        code: 'FORBIDDEN',
      },
      {
        name: 'unknown leave request → NOT_FOUND',
        persona: 'staff',
        run: (s) => s.leave.get('lr-missing' as LeaveRequestId),
        kind: 'not_found',
        code: 'NOT_FOUND',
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
