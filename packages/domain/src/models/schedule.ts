import type { Weekday } from '../enums/attendance';
import type { EmployeeId, IsoDate, LocalTime, ScheduleAssignmentId, WorkScheduleId } from '../ids';
import type { Timestamps, Versioned, WorkScheduleRef } from './common';

export interface WorkSchedule extends Versioned, Timestamps {
  id: WorkScheduleId;
  name: string;
  startTime: LocalTime;
  /** Earlier than or equal to `startTime` means the shift ends the next day. */
  endTime: LocalTime;
  /** Minutes after `startTime` before a check-in counts as late. */
  graceMinutes: number;
  workingDays: Weekday[];
  isDefault: boolean;
  /** Employees currently assigned. */
  assignedCount: number;
}

/** Point-in-time copy of a schedule stored on attendance records. */
export interface ScheduleSnapshot {
  scheduleId: WorkScheduleId;
  name: string;
  startTime: LocalTime;
  endTime: LocalTime;
  graceMinutes: number;
  workingDays: Weekday[];
}

export interface ScheduleAssignment {
  id: ScheduleAssignmentId;
  employeeId: EmployeeId;
  schedule: WorkScheduleRef;
  effectiveFrom: IsoDate;
  /** `null` = open-ended. */
  effectiveTo: IsoDate | null;
}
