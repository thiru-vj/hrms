import { HolidayType } from '@hrms/domain';
import { z } from 'zod';
import { isoDateSchema, optionalText, requiredText, versionSchema } from '../common/primitives';

/** Output = `CreateHolidayInput`. */
export const holidayFormSchema = z.object({
  date: isoDateSchema,
  name: requiredText(120),
  type: z.enum(HolidayType),
  description: optionalText(500),
});

/** Output = `UpdateHolidayInput`. */
export const holidayUpdateSchema = holidayFormSchema.extend({ version: versionSchema });

export type HolidayForm = z.input<typeof holidayFormSchema>;
