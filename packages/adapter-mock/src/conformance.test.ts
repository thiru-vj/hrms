import type { EmployeeSortField } from '@hrms/data-access';
import {
  CORE_SUITES,
  appErrorConformance,
  defineConformanceSuite,
  pagingConformance,
} from '@hrms/data-access/testing';
import type { EmployeeSummary } from '@hrms/domain';
import { FIXTURE_IDS, createTestMockAdapter } from './testing';

/**
 * The shared adapter conformance kit (doc 11 §4) against the mock adapter.
 * Feature batches append their suites here (paging for their lists, AppError probes for
 * their forbidden / not-found / validation cases).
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
      // B12-B14 (group A)
      {
        name: 'staff listing employees → FORBIDDEN',
        persona: 'staff',
        run: (s) => s.employees.list({}),
        kind: 'forbidden',
        code: 'FORBIDDEN',
      },
      {
        name: 'manager opening an employee outside the team → NOT_FOUND',
        persona: 'manager',
        run: (s) => s.employees.get(FIXTURE_IDS.employees.morganHale),
        kind: 'not_found',
        code: 'NOT_FOUND',
      },
      {
        name: 'profile update with a non-allow-listed field → VALIDATION_ERROR',
        persona: 'staff',
        run: (s) =>
          s.me.updateProfile({
            phone: null,
            personalEmail: null,
            address: null,
            emergencyContact: null,
            version: 1,
            workEmail: 'x@y.z',
          } as Parameters<typeof s.me.updateProfile>[0]),
        kind: 'validation',
        code: 'VALIDATION_ERROR',
      },
    ]),
    pagingConformance<EmployeeSummary, EmployeeSortField>({
      name: 'employees.list',
      persona: 'admin',
      list: (s, q) => s.employees.list(q),
      id: (e) => e.id,
      sort: { field: 'lastName', value: (e) => e.lastName.toLowerCase() },
    }),
  ],
});
