import type { DataMode } from '@hrms/domain';

export interface SystemService {
  /** Which adapter is serving the data. */
  getDataMode(): DataMode;
  /** Demo: wipe and re-seed the mock DB. Live: `NOT_SUPPORTED_IN_MODE`. */
  resetDemoData(): Promise<void>;
}
