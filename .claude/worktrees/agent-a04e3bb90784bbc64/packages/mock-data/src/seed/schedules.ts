import { asScheduleAssignmentId, asWorkScheduleId } from '@hrms/domain';
import type {
  IsoInstant,
  ScheduleAssignment,
  ScheduleSnapshot,
  WorkSchedule,
  WorkScheduleId,
  WorkScheduleRef,
} from '@hrms/domain';
import type { EmployeeRow } from '../dataset';
import { DEMO_WORKWEEK, GENERAL_SCHEDULE_ID } from './organization';
import { isCurrentEmployee } from './departments';
import { shortId } from './refs';

export type ScheduleKey = 'general' | 'early';

export const EARLY_SCHEDULE_ID = asWorkScheduleId('sch-early');

interface ScheduleDef {
  key: ScheduleKey;
  id: WorkScheduleId;
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  isDefault: boolean;
}

export const SCHEDULE_DEFS: readonly ScheduleDef[] = [
  {
    key: 'general',
    id: GENERAL_SCHEDULE_ID,
    name: 'General',
    startTime: '09:30',
    endTime: '18:30',
    graceMinutes: 10,
    isDefault: true,
  },
  {
    key: 'early',
    id: EARLY_SCHEDULE_ID,
    name: 'Early',
    startTime: '07:00',
    endTime: '16:00',
    graceMinutes: 10,
    isDefault: false,
  },
];

export function scheduleRef(key: ScheduleKey): WorkScheduleRef {
  const def = SCHEDULE_DEFS.find((s) => s.key === key);
  if (!def) throw new Error(`Unknown schedule ${key}`);
  return { id: def.id, name: def.name };
}

export function scheduleSnapshot(schedule: WorkSchedule): ScheduleSnapshot {
  return {
    scheduleId: schedule.id,
    name: schedule.name,
    startTime: schedule.startTime,
    endTime: schedule.endTime,
    graceMinutes: schedule.graceMinutes,
    workingDays: [...schedule.workingDays],
  };
}

export function buildSchedules(
  employees: readonly EmployeeRow[],
  createdAt: IsoInstant,
): { schedules: WorkSchedule[]; scheduleAssignments: ScheduleAssignment[] } {
  const schedules: WorkSchedule[] = SCHEDULE_DEFS.map((def) => ({
    id: def.id,
    name: def.name,
    startTime: def.startTime,
    endTime: def.endTime,
    graceMinutes: def.graceMinutes,
    workingDays: [...DEMO_WORKWEEK],
    isDefault: def.isDefault,
    assignedCount: employees.filter((e) => e.workSchedule?.id === def.id && isCurrentEmployee(e))
      .length,
    version: 1,
    createdAt,
    updatedAt: createdAt,
  }));
  const scheduleAssignments: ScheduleAssignment[] = employees.flatMap((e) =>
    e.workSchedule
      ? [
          {
            id: asScheduleAssignmentId(`sca-${shortId(e.id)}`),
            employeeId: e.id,
            schedule: e.workSchedule,
            effectiveFrom: e.dateOfJoining,
            effectiveTo: e.employmentStatus === 'INACTIVE' ? e.dateOfExit : null,
          },
        ]
      : [],
  );
  return { schedules, scheduleAssignments };
}
