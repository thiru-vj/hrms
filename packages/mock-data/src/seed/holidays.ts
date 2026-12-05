/**
 * ~12 company holidays for the current year, with generic names. Weekend dates move to the
 * next Monday. If the fixed calendar leaves no holiday in the past 90 days or the next 60
 * (e.g. early January), a "Company Rest Day" is added so the demo always shows both.
 */
import { HolidayType, asHolidayId } from '@hrms/domain';
import type { Holiday, IsoDate } from '@hrms/domain';
import { addDays, diffDays, isoWeekday, yearOf } from '@hrms/shared-utils';
import type { SeedContext } from './context';

interface HolidayDef {
  month: number;
  day: number;
  name: string;
  type: HolidayType;
  description: string | null;
}

const HOLIDAY_DEFS: readonly HolidayDef[] = [
  {
    month: 1,
    day: 1,
    name: "New Year's Day",
    type: HolidayType.PUBLIC,
    description: 'Office closed.',
  },
  {
    month: 2,
    day: 17,
    name: "Founders' Day",
    type: HolidayType.PUBLIC,
    description: 'Celebrating the day Lumen Works started.',
  },
  {
    month: 3,
    day: 20,
    name: 'Spring Holiday',
    type: HolidayType.PUBLIC,
    description: null,
  },
  {
    month: 4,
    day: 14,
    name: 'Wellness Day',
    type: HolidayType.OPTIONAL,
    description: 'Optional day off to recharge.',
  },
  {
    month: 5,
    day: 1,
    name: 'Labour Day',
    type: HolidayType.PUBLIC,
    description: 'Office closed.',
  },
  {
    month: 6,
    day: 26,
    name: 'Mid-year Break',
    type: HolidayType.PUBLIC,
    description: 'A long weekend halfway through the year.',
  },
  {
    month: 8,
    day: 14,
    name: 'Community Day',
    type: HolidayType.PUBLIC,
    description: 'Volunteer with a local cause, or rest.',
  },
  {
    month: 9,
    day: 18,
    name: 'Harvest Festival',
    type: HolidayType.PUBLIC,
    description: null,
  },
  {
    month: 10,
    day: 23,
    name: 'Festival of Lights',
    type: HolidayType.PUBLIC,
    description: 'Office closed.',
  },
  {
    month: 11,
    day: 26,
    name: 'Gratitude Day',
    type: HolidayType.OPTIONAL,
    description: 'Optional holiday.',
  },
  {
    month: 12,
    day: 24,
    name: 'Year-end Holiday',
    type: HolidayType.PUBLIC,
    description: 'Office closed for the end of the year.',
  },
  {
    month: 12,
    day: 31,
    name: "New Year's Eve",
    type: HolidayType.OPTIONAL,
    description: 'Optional holiday.',
  },
];

function nextWeekday(date: IsoDate): IsoDate {
  const wd = isoWeekday(date);
  return wd === 6 ? addDays(date, 2) : wd === 7 ? addDays(date, 1) : date;
}

function iso(year: number, month: number, day: number): IsoDate {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function buildHolidays(ctx: SeedContext): Holiday[] {
  const taken = new Set<IsoDate>();
  const holidays: Holiday[] = [];
  const add = (date: IsoDate, name: string, type: HolidayType, description: string | null) => {
    let d = nextWeekday(date);
    while (taken.has(d)) d = nextWeekday(addDays(d, 1));
    taken.add(d);
    holidays.push({
      id: asHolidayId(`hol-${d}`),
      date: d,
      name,
      type,
      description,
      version: 1,
    });
  };

  for (const def of HOLIDAY_DEFS) {
    // Keep the holiday in the current year even if the Monday shift would push it out.
    const date = iso(ctx.year, def.month, def.day);
    const shifted = nextWeekday(date);
    add(
      yearOf(shifted) === ctx.year ? date : addDays(date, -2),
      def.name,
      def.type,
      def.description,
    );
  }

  const inPast = (h: Holiday) =>
    diffDays(h.date, ctx.today) < 0 && diffDays(h.date, ctx.today) >= -90;
  const inNext = (h: Holiday) =>
    diffDays(h.date, ctx.today) > 0 && diffDays(h.date, ctx.today) <= 60;
  if (!holidays.some(inPast)) {
    add(ctx.day(-30), 'Company Rest Day', HolidayType.PUBLIC, 'An extra day off for everyone.');
  }
  if (!holidays.some(inNext)) {
    add(ctx.day(30), 'Company Rest Day', HolidayType.PUBLIC, 'An extra day off for everyone.');
  }

  return holidays.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
