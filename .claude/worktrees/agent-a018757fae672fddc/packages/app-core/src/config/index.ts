/** Runtime configuration types (doc 11 §7). Apps parse their env into `RuntimeConfig`. */
export { DEFAULT_RUNTIME_CONFIG, parseDataModes, parseLatencyRange } from '@hrms/data-access';
export type { LatencyRange, RuntimeConfig } from '@hrms/data-access';
export { DATA_MODES } from '@hrms/domain';
export type { DataMode } from '@hrms/domain';
