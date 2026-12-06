import type { UpdateCompanySettingsInput } from '@hrms/data-access';
import { appErrorConformance, defineConformanceSuite } from '@hrms/data-access/testing';
import { createTestMockAdapter } from './testing';

const VALID: UpdateCompanySettingsInput = {
  name: 'Lumen Works',
  timeZone: 'Asia/Kolkata',
  countryCode: 'IN',
  leaveYearStartMonth: 1,
  weekendDays: [6, 7],
  weekStartsOn: 1,
  version: 1,
};

/**
 * Conformance suites of group H (B27: settings), kept apart from `conformance.test.ts` so
 * parallel feature branches merge cleanly. The same suites will run against the REST
 * adapter in B30.
 */
defineConformanceSuite(
  'adapter-mock (settings)',
  async () => (await createTestMockAdapter()).services,
  {
    suites: [
      appErrorConformance([
        {
          name: 'manager updating company settings → forbidden',
          persona: 'manager',
          run: (s) => s.settings.updateCompany(VALID),
          kind: 'forbidden',
          code: 'FORBIDDEN',
        },
        {
          name: 'a stale version → VERSION_CONFLICT',
          persona: 'admin',
          run: (s) => s.settings.updateCompany({ ...VALID, version: 99 }),
          kind: 'conflict',
          code: 'VERSION_CONFLICT',
        },
        {
          name: 'seven weekend days → VALIDATION_ERROR',
          persona: 'admin',
          run: (s) => s.settings.updateCompany({ ...VALID, weekendDays: [1, 2, 3, 4, 5, 6, 7] }),
          kind: 'validation',
          code: 'VALIDATION_ERROR',
        },
      ]),
    ],
  },
);
