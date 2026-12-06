/**
 * `@hrms/adapter-mock/testing`: fixture data and a one-line test adapter.
 * Only for tests (this package's and app-core's).
 */
import { createFixedClock, createMemoryStorage } from '@hrms/data-access';
import type { FixedClock, MemoryStorageDriver } from '@hrms/data-access';
import { createMockAdapter } from '../create-mock-services';
import type { CreateMockServicesOptions, MockAdapterHandle } from '../create-mock-services';
import { FIXTURE_NOW, createFixtureDataset } from './fixture';

export {
  FIXTURE_IDS,
  FIXTURE_NOW,
  FIXTURE_TIME_ZONE,
  FIXTURE_TODAY,
  createFixtureDataset,
} from './fixture';
// Group C (attendance + corrections)
export {
  FIXTURE_HOLIDAY_DATE,
  FIXTURE_SCHEDULE_ID,
  createAttendanceFixture,
} from './attendance-fixture';
// Group D (leave): opt-in leave types, policies, balances and a holiday.
export { FIXTURE_LEAVE_IDS, FIXTURE_LEAVE_YEAR, createLeaveFixture } from './leave-fixture';
// Group F (dashboards, B23)
export { createDashboardsFixture } from './dashboards-fixture';
// Group B (B15–B17)
export { FIXTURE_ORG_IDS, fixtureOrgExtras } from './fixture';
// Group G (reports, B24)
export { FIXTURE_REPORT_LEAVE_ID, createReportsFixture } from './reports-fixture';

export interface TestMockAdapter extends MockAdapterHandle {
  storage: MemoryStorageDriver;
  clock: FixedClock;
}

/**
 * A mock adapter on memory storage, a fixed clock ({@link FIXTURE_NOW}), no latency and the
 * fixture dataset. Pass `storage` to share one storage between adapters (reload tests).
 */
export async function createTestMockAdapter(
  options: Partial<Omit<CreateMockServicesOptions, 'storage' | 'clock'>> & {
    storage?: MemoryStorageDriver;
    clock?: FixedClock;
  } = {},
): Promise<TestMockAdapter> {
  const storage = options.storage ?? createMemoryStorage();
  const clock = options.clock ?? createFixedClock(FIXTURE_NOW);
  const handle = await createMockAdapter({
    seed: () => createFixtureDataset(),
    saveDebounceMs: 0,
    ...options,
    storage,
    clock,
  });
  return { ...handle, storage, clock };
}
