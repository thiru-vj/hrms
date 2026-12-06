import type { HolidayType } from '../enums/attendance';
import type { HolidayId, IsoDate } from '../ids';
import type { Versioned } from './common';

export interface Holiday extends Versioned {
  id: HolidayId;
  date: IsoDate;
  name: string;
  type: HolidayType;
  description: string | null;
}
