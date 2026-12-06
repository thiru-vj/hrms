import type {
  EmployeeId,
  IsoDate,
  LocalTime,
  ScheduleAssignment,
  Weekday,
  WorkSchedule,
  WorkScheduleId,
} from '@hrms/domain';
import type { VersionInput } from './shared';

export interface CreateScheduleInput {
  name: string;
  startTime: LocalTime;
  endTime: LocalTime;
  graceMinutes: number;
  workingDays: Weekday[];
  isDefault: boolean;
}

export interface UpdateScheduleInput extends CreateScheduleInput, VersionInput {}

/** `PUT /employees/{id}/schedule`: closes the current assignment the day before. */
export interface AssignScheduleInput {
  scheduleId: WorkScheduleId;
  effectiveFrom: IsoDate;
}

/** Work schedules (`schedule:manage` for writes). */
export interface ScheduleService {
  /** All schedules (a handful, not paged). */
  list(): Promise<WorkSchedule[]>;
  get(id: WorkScheduleId): Promise<WorkSchedule>;
  create(input: CreateScheduleInput): Promise<WorkSchedule>;
  update(id: WorkScheduleId, input: UpdateScheduleInput): Promise<WorkSchedule>;
  assign(employeeId: EmployeeId, input: AssignScheduleInput): Promise<ScheduleAssignment>;
  /** Assignment history of an employee, newest first. */
  assignments(employeeId: EmployeeId): Promise<ScheduleAssignment[]>;
}
