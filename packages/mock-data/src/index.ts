/**
 * Public surface of @hrms/mock-data: dataset types, demo personas, the deterministic
 * generator and test factories (also available as `@hrms/mock-data/factories`).
 */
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
export { generateDemoDataset } from './seed/generate';
export { DEMO_EMAIL_DOMAIN, DEMO_ORGANIZATION_NAME } from './seed/organization';
export { summarizeDataset } from './summary';
export type { DemoDatasetSummary } from './summary';
export {
  buildAttendanceRecord,
  buildDataset,
  buildEmployee,
  buildLeaveRequest,
  resetFactorySequence,
} from './factories';
export type { BuildDatasetOptions } from './factories';
