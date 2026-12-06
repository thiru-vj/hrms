/** Public surface of the audit feature (B26): `/audit-logs` and the JSON diff viewer. */
export { AuditLogsPage, AUDIT_PAGE_SIZE } from './components/AuditLogsPage';
export { AuditDetailSheet } from './components/AuditDetailSheet';
export type { AuditDetailSheetProps } from './components/AuditDetailSheet';
export { JsonDiff } from './components/JsonDiff';
export type { JsonDiffProps } from './components/JsonDiff';
export { changesToSnapshots, diffJson, summarizeDiff } from './lib/json-diff';
export type { DiffEntry, DiffNode, DiffStatus, DiffSummary } from './lib/json-diff';
export { actionLabel, actionTone, entityTypeLabel, humanizeEnum } from './lib/labels';
