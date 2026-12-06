/**
 * Public surface of @hrms/mock-data. Types and personas now; the deterministic generator
 * lands in B07.
 */
import type { DemoDataset, GenerateDemoDatasetOptions } from './dataset';

export { DEMO_COLLECTIONS, DEMO_DATASET_SCHEMA_VERSION } from './dataset';
export type {
  DemoCollection,
  DemoDataset,
  DemoDatasetMeta,
  DemoSequences,
  EmployeeRow,
  GenerateDemoDatasetOptions,
  NotificationRow,
  SessionRow,
} from './dataset';
export {
  ADMIN_PERSONA,
  DEMO_ORGANIZATION_ID,
  DEMO_ORGANIZATION_SLUG,
  DEMO_PERSONAS,
  DEMO_PERSONA_BY_KEY,
  MANAGER_PERSONA,
  STAFF_MANAGER_ID,
  STAFF_PERSONA,
} from './personas';

/** Build the demo organization for `today` from `seed` (same inputs → same output). */
export function generateDemoDataset(_options: GenerateDemoDatasetOptions): DemoDataset {
  throw new Error('Implemented in B07');
}
