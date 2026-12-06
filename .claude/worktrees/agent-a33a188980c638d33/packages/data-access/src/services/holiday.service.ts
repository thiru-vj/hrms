import type { Holiday, HolidayId, HolidayType, IsoDate } from '@hrms/domain';
import type { VersionInput } from './shared';

export interface HolidayListQuery {
  year: number;
  type?: HolidayType;
}

export interface CreateHolidayInput {
  date: IsoDate;
  name: string;
  type: HolidayType;
  description: string | null;
}

export interface UpdateHolidayInput extends CreateHolidayInput, VersionInput {}

/** Readable by every signed-in user; writes need `holiday:manage`. */
export interface HolidayService {
  /** All holidays of a calendar year, sorted by date (≈12, so not paged). */
  list(query: HolidayListQuery): Promise<Holiday[]>;
  /** Holidays inside an inclusive date range (calendars, previews). */
  range(from: IsoDate, to: IsoDate): Promise<Holiday[]>;
  get(id: HolidayId): Promise<Holiday>;
  create(input: CreateHolidayInput): Promise<Holiday>;
  update(id: HolidayId, input: UpdateHolidayInput): Promise<Holiday>;
  delete(id: HolidayId): Promise<void>;
}
