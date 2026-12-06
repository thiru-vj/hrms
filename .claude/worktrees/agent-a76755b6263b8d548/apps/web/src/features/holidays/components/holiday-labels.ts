import type { HolidayType } from '@hrms/domain';
import type { BadgeTone } from '@hrms/ui-web';

export const HOLIDAY_TYPE_LABEL: Readonly<Record<HolidayType, string>> = {
  PUBLIC: 'Company holiday',
  OPTIONAL: 'Optional holiday',
};

export const HOLIDAY_TYPE_TONE: Readonly<Record<HolidayType, BadgeTone>> = {
  PUBLIC: 'primary',
  OPTIONAL: 'neutral',
};
