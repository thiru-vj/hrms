import type { DepartmentSortField, DesignationSortField } from '@hrms/data-access';
import {
  appErrorConformance,
  defineConformanceSuite,
  pagingConformance,
} from '@hrms/data-access/testing';
import type { Department, Designation } from '@hrms/domain';
import { createTestMockAdapter } from './testing';

/**
 * Conformance suites of group B (B15–B17: departments, designations, holidays, schedules),
 * kept apart from `conformance.test.ts` so parallel feature branches merge cleanly. The
 * same suites will run against the REST adapter in B30.
 */
defineConformanceSuite('adapter-mock (org)', async () => (await createTestMockAdapter()).services, {
  suites: [
    pagingConformance<Department, DepartmentSortField>({
      name: 'departments.list',
      persona: 'staff',
      list: (s, q) => s.departments.list(q),
      id: (d) => d.id,
      sort: { field: 'code', value: (d) => d.code },
      minItems: 3,
    }),
    pagingConformance<Designation, DesignationSortField>({
      name: 'designations.list',
      persona: 'staff',
      list: (s, q) => s.designations.list(q),
      id: (d) => d.id,
      sort: { field: 'code', value: (d) => d.code },
    }),
    appErrorConformance([
      {
        name: 'staff creating a department → forbidden',
        persona: 'staff',
        run: (s) =>
          s.departments.create({
            code: 'OPS',
            name: 'Operations',
            description: null,
            parentId: null,
            headEmployeeId: null,
          }),
        kind: 'forbidden',
        code: 'FORBIDDEN',
      },
      {
        name: 'deactivating a department with members → DEPARTMENT_HAS_ACTIVE_MEMBERS',
        persona: 'admin',
        run: async (s) => {
          const [first] = (await s.departments.list({})).items;
          return s.departments.deactivate(first?.id ?? ('' as Department['id']), {
            version: first?.version ?? 1,
          });
        },
        kind: 'conflict',
        code: 'DEPARTMENT_HAS_ACTIVE_MEMBERS',
      },
      {
        name: 'manager creating a holiday → forbidden',
        persona: 'manager',
        run: (s) =>
          s.holidays.create({ date: '2026-12-28', name: 'X', type: 'PUBLIC', description: null }),
        kind: 'forbidden',
        code: 'FORBIDDEN',
      },
      {
        name: 'staff creating a schedule → forbidden',
        persona: 'staff',
        run: (s) =>
          s.schedules.create({
            name: 'X',
            startTime: '09:00',
            endTime: '17:00',
            graceMinutes: 0,
            workingDays: [1],
            isDefault: false,
          }),
        kind: 'forbidden',
        code: 'FORBIDDEN',
      },
    ]),
  ],
});
