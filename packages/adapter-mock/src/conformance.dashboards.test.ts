import { appErrorConformance, defineConformanceSuite } from '@hrms/data-access/testing';
import { createTestMockAdapter } from './testing';

/**
 * Conformance probes of group F (B23 dashboards), kept apart from `conformance.test.ts` so
 * parallel feature branches merge cleanly. The same probes will run against the REST
 * adapter in B30.
 */
defineConformanceSuite(
  'adapter-mock (dashboards)',
  async () => (await createTestMockAdapter()).services,
  {
    suites: [
      appErrorConformance([
        {
          name: 'staff reading the admin dashboard → forbidden',
          persona: 'staff',
          run: (s) => s.dashboards.admin(),
          kind: 'forbidden',
          code: 'FORBIDDEN',
        },
        {
          name: 'staff reading the manager dashboard → forbidden',
          persona: 'staff',
          run: (s) => s.dashboards.manager(),
          kind: 'forbidden',
          code: 'FORBIDDEN',
        },
        {
          name: 'manager reading the admin dashboard → forbidden',
          persona: 'manager',
          run: (s) => s.dashboards.admin(),
          kind: 'forbidden',
          code: 'FORBIDDEN',
        },
      ]),
    ],
  },
);
