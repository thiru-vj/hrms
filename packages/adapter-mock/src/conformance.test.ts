import type { EmployeeSortField } from '@hrms/data-access';
import {
  CORE_SUITES,
  appErrorConformance,
  defineConformanceSuite,
  pagingConformance,
} from '@hrms/data-access/testing';
import type { EmployeeSummary, LeaveRequestId } from '@hrms/domain';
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
