import {
  appErrorConformance,
  defineConformanceSuite,
  pagingConformance,
} from '@hrms/data-access/testing';
import type { EmployeeReportRow } from '@hrms/domain';
import { createTestMockAdapter } from './testing';

/**
 * Conformance suites of group G (B24 reports), kept apart from `conformance.test.ts` so
 * parallel feature branches merge cleanly. The same suites will run against the REST
 * adapter in B30.
 */
defineConformanceSuite(
  'adapter-mock (reports)',
  async () => (await createTestMockAdapter()).services,
  {
    suites: [
      pagingConformance<EmployeeReportRow, keyof EmployeeReportRow>({
        name: 'reports.run(employees)',
        persona: 'admin',
        list: (s, q) => s.reports.run('employees', {}, q),
        id: (r) => r.employeeCode,
        sort: { field: 'employeeCode', value: (r) => r.employeeCode },
      }),
      appErrorConformance([
        {
          name: 'staff running a report → forbidden',
          persona: 'staff',
          run: (s) => s.reports.run('employees', {}),
          kind: 'forbidden',
          code: 'FORBIDDEN',
        },
        {
          name: 'manager running the departments report → forbidden',
          persona: 'manager',
          run: (s) => s.reports.run('departments', {}),
          kind: 'forbidden',
          code: 'FORBIDDEN',
        },
        {
          name: 'staff exporting a report → forbidden',
          persona: 'staff',
          run: (s) => s.reports.exportCsv('attendance', { from: '2026-12-01', to: '2026-12-07' }),
          kind: 'forbidden',
          code: 'FORBIDDEN',
        },
        {
          name: 'unknown report type → not_found',
          persona: 'admin',
          run: (s) => s.reports.run('headcount' as never, {} as never),
          kind: 'not_found',
          code: 'NOT_FOUND',
        },
        {
          name: 'attendance report with an inverted range → INVALID_DATE_RANGE',
          persona: 'admin',
          run: (s) => s.reports.run('attendance', { from: '2026-12-07', to: '2026-12-01' }),
          kind: 'validation',
          code: 'INVALID_DATE_RANGE',
        },
      ]),
    ],
  },
);
