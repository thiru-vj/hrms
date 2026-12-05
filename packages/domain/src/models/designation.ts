import type { RecordStatus } from '../enums/people';
import type { DesignationId } from '../ids';
import type { DesignationRef, Timestamps, Versioned } from './common';

export interface Designation extends Versioned, Timestamps {
  id: DesignationId;
  code: string;
  title: string;
  /** 1 = most junior; higher = more senior. */
  level: number;
  parent: DesignationRef | null;
  employeeCount: number;
  status: RecordStatus;
}
