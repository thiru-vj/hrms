import type { WorkScheduleId } from '@hrms/domain';
import { z } from 'zod';
import {
  idSchema,
  isoDateSchema,
  localTimeSchema,
  requiredText,
  versionSchema,
  weekdayListSchema,
} from '../common/primitives';

const scheduleFields = {
  name: requiredText(80),
  startTime: localTimeSchema,
  /** At or before `startTime` = ends the next day (night shift). */
  endTime: localTimeSchema,
  graceMinutes: z
    .number()
    .int('Use whole minutes.')
    .min(0, 'Cannot be negative.')
    .max(240, 'At most 240 minutes.'),
  workingDays: weekdayListSchema.refine((d) => d.length > 0, 'Choose at least one working day.'),
  isDefault: z.boolean(),
};

const START_NOT_END = { error: 'Start and end time must differ.', path: ['endTime'] };

/** Output = `CreateScheduleInput`. */
export const scheduleFormSchema = z
  .object(scheduleFields)
  .refine((v) => v.startTime !== v.endTime, START_NOT_END);

/** Output = `UpdateScheduleInput`. */
export const scheduleUpdateSchema = z
  .object({ ...scheduleFields, version: versionSchema })
  .refine((v) => v.startTime !== v.endTime, START_NOT_END);

/** Output = `AssignScheduleInput`. */
export const assignScheduleSchema = z.object({
  scheduleId: idSchema<WorkScheduleId>(),
  effectiveFrom: isoDateSchema,
});

export type ScheduleForm = z.input<typeof scheduleFormSchema>;
