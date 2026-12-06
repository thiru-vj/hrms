/**
 * Public surface of @hrms/adapter-mock: the demo-mode implementation of `HrmsServices`
 * (doc 11 §5). Apps load it through `mockAdapterLoader` (dynamic import, code-split).
 * The engine pieces are exported for tests and devtools; UI code never imports this package.
 */
export {
  DEFAULT_DEMO_SEED,
  DEFAULT_DEMO_TIME_ZONE,
  DEFAULT_MOCK_LATENCY,
  createMockAdapter,
  createMockServices,
  getMockAdapterHandle,
  mockAdapterLoader,
} from './create-mock-services';
export type { CreateMockServicesOptions, MockAdapterHandle } from './create-mock-services';
export { createMockContext } from './context';
export type { MockConfig, MockContext } from './context';
export { createMockDb } from './db/mock-db';
export type { DemoSingleton, MockDb, Row, RowPatch, UpdateOptions } from './db/mock-db';
export { DEMO_DB_STORAGE_KEY, loadDataset, saveDataset } from './db/persistence';
export type { LoadReason, Persistence, SeedFn } from './db/persistence';
export { DEMO_SESSION_STORAGE_KEY } from './engine/actor';
export type { Actor } from './engine/actor';
export { diffChanges, maskSensitive, recordAudit } from './engine/audit';
export type { AuditEntry } from './engine/audit';
export { DEMO_FAULTS, parseDemoFault } from './engine/faults';
export type { DemoFault } from './engine/faults';
export {
  hasPermission,
  isTeamMember,
  isVisible,
  requireActor,
  requirePermission,
  requireVisible,
  scopeFor,
  teamMemberIds,
} from './engine/guard';
export type { Scope, ScopePermissions, VisibilityPermissions } from './engine/guard';
export { mockErrors, toMockAppError } from './engine/errors';
export { notify } from './engine/notify';
export type { NotificationMessage } from './engine/notify';
export { cursorPaginate, eq, filterItems, listItems, matchesSearch, oneOf } from './engine/query';
export type { Filter, ListOptions, SearchSpec } from './engine/query';
export { toCurrentUser, toEmployee, toEmployeeRef, toEmployeeSummary } from './engine/views';
export { withEngine } from './engine/with-engine';
