/**
 * The demo roster: 48 people in 8 departments with a single reporting tree rooted at the
 * CEO. Names are invented, varied and neutral. Structure (who reports to whom, statuses)
 * is fixed so persona invariants hold for every seed; dates and personal details vary.
 */
import {
  EmploymentStatus,
  EmploymentType,
  Gender,
  Role,
  asEmployeeId,
  asUserId,
  formatEmployeeCode,
  fullName as joinName,
} from '@hrms/domain';
import type { EmployeeId, IsoDate } from '@hrms/domain';
import { addDays, isoWeekday } from '@hrms/shared-utils';
import type { EmployeeRow } from '../dataset';
import { ADMIN_PERSONA, MANAGER_PERSONA, STAFF_PERSONA } from '../personas';
import type { SeedContext } from './context';
import { departmentRef } from './departments';
import type { DepartmentKey } from './departments';
import { designationRef } from './designations';
import type { DesignationKey } from './designations';
import { DEMO_EMAIL_DOMAIN, countryForZone } from './organization';
import { employeeRef } from './refs';
import { scheduleRef } from './schedules';
import type { ScheduleKey } from './schedules';

export interface RosterEntry {
  first: string;
  last: string;
  dept: DepartmentKey;
  designation: DesignationKey;
  /** Roster key (`first-last`, lowercase) of the reporting manager. */
  manager: string | null;
  gender: Gender;
  admin?: boolean;
  status?: EmploymentStatus;
  type?: EmploymentType;
  schedule?: ScheduleKey;
  /** Joined between `[min, max]` days before today. */
  tenure: readonly [number, number];
  /** INACTIVE: left this many days ago. */
  exitDaysAgo?: number;
}

const F = Gender.FEMALE;
const M = Gender.MALE;
const X = Gender.NON_BINARY;

export const DEMO_ROSTER: readonly RosterEntry[] = [
  // Operations (the CEO sits here)
  {
    first: 'Elena',
    last: 'Vasquez',
    dept: 'ops',
    designation: 'ceo',
    manager: null,
    gender: F,
    admin: true,
    tenure: [2180, 2190],
  },
  {
    first: 'Kwame',
    last: 'Mensah',
    dept: 'ops',
    designation: 'mgr',
    manager: 'elena-vasquez',
    gender: M,
    tenure: [1900, 2100],
  },
  {
    first: 'Sofia',
    last: 'Rossi',
    dept: 'ops',
    designation: 'assoc',
    manager: 'kwame-mensah',
    gender: F,
    schedule: 'early',
    tenure: [400, 1500],
  },
  {
    first: 'Arjun',
    last: 'Mehta',
    dept: 'ops',
    designation: 'assoc',
    manager: 'kwame-mensah',
    gender: M,
    schedule: 'early',
    tenure: [300, 1200],
  },
  {
    first: 'Lina',
    last: 'Haddad',
    dept: 'ops',
    designation: 'assoc',
    manager: 'kwame-mensah',
    gender: F,
    schedule: 'early',
    status: EmploymentStatus.ON_NOTICE,
    tenure: [500, 1300],
  },
  {
    first: 'Tomas',
    last: 'Silva',
    dept: 'ops',
    designation: 'intern',
    manager: 'kwame-mensah',
    gender: M,
    schedule: 'early',
    type: EmploymentType.INTERN,
    tenure: [100, 160],
  },
  // Human Resources
  {
    first: 'Alex',
    last: 'Morgan',
    dept: 'hr',
    designation: 'hop',
    manager: 'elena-vasquez',
    gender: X,
    admin: true,
    tenure: [1700, 1800],
  },
  {
    first: 'Taylor',
    last: 'Brooks',
    dept: 'hr',
    designation: 'hrbp',
    manager: 'alex-morgan',
    gender: F,
    admin: true,
    tenure: [900, 1200],
  },
  {
    first: 'Aisha',
    last: 'Bello',
    dept: 'hr',
    designation: 'assoc',
    manager: 'alex-morgan',
    gender: F,
    tenure: [300, 900],
  },
  {
    first: 'Ravi',
    last: 'Iyer',
    dept: 'hr',
    designation: 'assoc',
    manager: 'alex-morgan',
    gender: M,
    tenure: [16, 20],
  },
  // Engineering
  {
    first: 'Nadia',
    last: 'Okafor',
    dept: 'eng',
    designation: 'dir',
    manager: 'elena-vasquez',
    gender: F,
    tenure: [1800, 2050],
  },
  {
    first: 'Sam',
    last: 'Patel',
    dept: 'eng',
    designation: 'engl',
    manager: 'nadia-okafor',
    gender: M,
    tenure: [1300, 1450],
  },
  {
    first: 'Jordan',
    last: 'Lee',
    dept: 'eng',
    designation: 'se',
    manager: 'sam-patel',
    gender: X,
    tenure: [600, 800],
  },
  {
    first: 'Mei',
    last: 'Tanaka',
    dept: 'eng',
    designation: 'sse',
    manager: 'sam-patel',
    gender: F,
    tenure: [900, 1400],
  },
  {
    first: 'Diego',
    last: 'Alvarez',
    dept: 'eng',
    designation: 'sse',
    manager: 'sam-patel',
    gender: M,
    tenure: [800, 1300],
  },
  {
    first: 'Amara',
    last: 'Nwosu',
    dept: 'eng',
    designation: 'se',
    manager: 'sam-patel',
    gender: F,
    tenure: [300, 700],
  },
  {
    first: 'Lucas',
    last: 'Ferreira',
    dept: 'eng',
    designation: 'se',
    manager: 'sam-patel',
    gender: M,
    tenure: [250, 600],
  },
  {
    first: 'Hana',
    last: 'Kim',
    dept: 'eng',
    designation: 'se',
    manager: 'sam-patel',
    gender: F,
    type: EmploymentType.CONTRACT,
    tenure: [150, 400],
  },
  {
    first: 'Omar',
    last: 'Farouk',
    dept: 'eng',
    designation: 'engl',
    manager: 'nadia-okafor',
    gender: M,
    tenure: [1100, 1600],
  },
  {
    first: 'Grace',
    last: 'Liu',
    dept: 'eng',
    designation: 'sse',
    manager: 'omar-farouk',
    gender: F,
    tenure: [700, 1500],
  },
  {
    first: 'Mateo',
    last: 'Gomez',
    dept: 'eng',
    designation: 'se',
    manager: 'omar-farouk',
    gender: M,
    tenure: [300, 900],
  },
  {
    first: 'Ingrid',
    last: 'Larsen',
    dept: 'eng',
    designation: 'se',
    manager: 'omar-farouk',
    gender: F,
    status: EmploymentStatus.ON_NOTICE,
    tenure: [500, 1100],
  },
  {
    first: 'Yusuf',
    last: 'Demir',
    dept: 'eng',
    designation: 'se',
    manager: 'omar-farouk',
    gender: M,
    type: EmploymentType.PART_TIME,
    tenure: [200, 700],
  },
  {
    first: 'Chloe',
    last: 'Martin',
    dept: 'eng',
    designation: 'intern',
    manager: 'omar-farouk',
    gender: F,
    type: EmploymentType.INTERN,
    tenure: [55, 65],
  },
  {
    first: 'Ben',
    last: 'Carter',
    dept: 'eng',
    designation: 'se',
    manager: 'omar-farouk',
    gender: M,
    status: EmploymentStatus.INACTIVE,
    tenure: [500, 1200],
    exitDaysAgo: 40,
  },
  // Product
  {
    first: 'Leila',
    last: 'Ahmadi',
    dept: 'prd',
    designation: 'dir',
    manager: 'elena-vasquez',
    gender: F,
    tenure: [1500, 1900],
  },
  {
    first: 'Noah',
    last: 'Fischer',
    dept: 'prd',
    designation: 'pm',
    manager: 'leila-ahmadi',
    gender: M,
    tenure: [600, 1400],
  },
  {
    first: 'Zara',
    last: 'Hussain',
    dept: 'prd',
    designation: 'pm',
    manager: 'leila-ahmadi',
    gender: F,
    tenure: [400, 1100],
  },
  {
    first: 'Kenji',
    last: 'Watanabe',
    dept: 'prd',
    designation: 'assoc',
    manager: 'leila-ahmadi',
    gender: M,
    tenure: [200, 800],
  },
  {
    first: 'Olivia',
    last: 'Brown',
    dept: 'prd',
    designation: 'assoc',
    manager: 'leila-ahmadi',
    gender: F,
    tenure: [200, 700],
  },
  // Design
  {
    first: 'Isabel',
    last: 'Moreno',
    dept: 'des',
    designation: 'mgr',
    manager: 'elena-vasquez',
    gender: F,
    tenure: [1300, 1800],
  },
  {
    first: 'Felix',
    last: 'Wagner',
    dept: 'des',
    designation: 'sdes',
    manager: 'isabel-moreno',
    gender: M,
    tenure: [700, 1300],
  },
  {
    first: 'Priya',
    last: 'Nair',
    dept: 'des',
    designation: 'des',
    manager: 'isabel-moreno',
    gender: F,
    tenure: [250, 900],
  },
  {
    first: 'Ethan',
    last: 'Wright',
    dept: 'des',
    designation: 'des',
    manager: 'isabel-moreno',
    gender: M,
    status: EmploymentStatus.INACTIVE,
    tenure: [600, 1300],
    exitDaysAgo: 120,
  },
  // Sales
  {
    first: 'Marcus',
    last: 'Reid',
    dept: 'sal',
    designation: 'dir',
    manager: 'elena-vasquez',
    gender: M,
    tenure: [1400, 1900],
  },
  {
    first: 'Ana',
    last: 'Costa',
    dept: 'sal',
    designation: 'sspec',
    manager: 'marcus-reid',
    gender: F,
    tenure: [700, 1500],
  },
  {
    first: 'David',
    last: 'Cohen',
    dept: 'sal',
    designation: 'assoc',
    manager: 'marcus-reid',
    gender: M,
    tenure: [300, 1000],
  },
  {
    first: 'Fatima',
    last: 'Malik',
    dept: 'sal',
    designation: 'assoc',
    manager: 'marcus-reid',
    gender: F,
    tenure: [300, 900],
  },
  {
    first: 'Ryan',
    last: 'Walsh',
    dept: 'sal',
    designation: 'assoc',
    manager: 'marcus-reid',
    gender: M,
    status: EmploymentStatus.ON_NOTICE,
    tenure: [400, 1000],
  },
  {
    first: 'Mia',
    last: 'Johansson',
    dept: 'sal',
    designation: 'assoc',
    manager: 'marcus-reid',
    gender: F,
    tenure: [150, 500],
  },
  // Marketing
  {
    first: 'Julia',
    last: 'Novak',
    dept: 'mkt',
    designation: 'mgr',
    manager: 'elena-vasquez',
    gender: F,
    tenure: [1200, 1700],
  },
  {
    first: 'Samuel',
    last: 'Osei',
    dept: 'mkt',
    designation: 'sspec',
    manager: 'julia-novak',
    gender: M,
    tenure: [600, 1200],
  },
  {
    first: 'Ella',
    last: 'Thompson',
    dept: 'mkt',
    designation: 'assoc',
    manager: 'julia-novak',
    gender: F,
    tenure: [300, 900],
  },
  {
    first: 'Victor',
    last: 'Petrov',
    dept: 'mkt',
    designation: 'assoc',
    manager: 'julia-novak',
    gender: M,
    type: EmploymentType.CONTRACT,
    tenure: [150, 450],
  },
  {
    first: 'Sara',
    last: 'Lindqvist',
    dept: 'mkt',
    designation: 'assoc',
    manager: 'julia-novak',
    gender: F,
    status: EmploymentStatus.INACTIVE,
    tenure: [400, 1000],
    exitDaysAgo: 15,
  },
  // Finance
  {
    first: 'Daniel',
    last: 'Kowalski',
    dept: 'fin',
    designation: 'mgr',
    manager: 'elena-vasquez',
    gender: M,
    tenure: [1500, 2000],
  },
  {
    first: 'Maya',
    last: 'Singh',
    dept: 'fin',
    designation: 'acct',
    manager: 'daniel-kowalski',
    gender: F,
    tenure: [500, 1400],
  },
  {
    first: 'Leo',
    last: 'Brennan',
    dept: 'fin',
    designation: 'acct',
    manager: 'daniel-kowalski',
    gender: M,
    schedule: 'early',
    tenure: [300, 1000],
  },
];

/** Department heads by roster key. */
export const DEPARTMENT_HEAD_KEYS: Readonly<Record<DepartmentKey, string>> = {
  hr: 'alex-morgan',
  eng: 'nadia-okafor',
  prd: 'leila-ahmadi',
  des: 'isabel-moreno',
  sal: 'marcus-reid',
  mkt: 'julia-novak',
  fin: 'daniel-kowalski',
  ops: 'kwame-mensah',
};

export function rosterKey(entry: Pick<RosterEntry, 'first' | 'last'>): string {
  return `${entry.first}-${entry.last}`.toLowerCase();
}

export const employeeIdFor = (key: string): EmployeeId => asEmployeeId(`emp-${key}`);
export const userIdFor = (key: string) => asUserId(`usr-${key}`);

/** Move a weekend date to the following Monday. */
function toWeekday(date: IsoDate): IsoDate {
  const wd = isoWeekday(date);
  return wd === 6 ? addDays(date, 2) : wd === 7 ? addDays(date, 1) : date;
}

/** Move a weekend date back to the preceding Friday. */
function toWeekdayBack(date: IsoDate): IsoDate {
  const wd = isoWeekday(date);
  return wd === 6 ? addDays(date, -1) : wd === 7 ? addDays(date, -2) : date;
}

const STREETS = [
  'Lantern Street',
  'Harbor View Road',
  'Maple Avenue',
  'Orchard Lane',
  'Riverside Drive',
  'Cedar Court',
  'Hillcrest Road',
  'Station Road',
];
const CITIES = ['Northbridge', 'Lakeside', 'Riverton', 'Eastport', 'Westfield', 'Brookhaven'];
const RELATIONSHIPS = ['Partner', 'Parent', 'Sibling', 'Friend', 'Spouse'];
const CONTACT_FIRST = ['Robin', 'Casey', 'Jamie', 'Avery', 'Quinn', 'Rowan', 'Morgan', 'Drew'];

function phone(n: number): string {
  return `+1 555 01${String(n % 100).padStart(2, '0')} ${String(1000 + ((n * 37) % 9000))}`;
}

export interface BuiltEmployees {
  employees: EmployeeRow[];
  /** Employee id by roster key. */
  idByKey: ReadonlyMap<string, EmployeeId>;
  /** Organization founding day (the CEO's joining date). */
  foundedOn: IsoDate;
}

/**
 * Build employee rows. Codes (`EMP-00001`…) follow joining order; roles come from the
 * position: ADMIN for the roster admins, MANAGER for anyone with active reports.
 */
export function buildEmployees(ctx: SeedContext, roster = DEMO_ROSTER): BuiltEmployees {
  const rng = ctx.rng('employees');
  const country = countryForZone(ctx.timeZone);

  const drafts = roster.map((entry, index) => {
    const key = rosterKey(entry);
    const [minAgo, maxAgo] = entry.tenure;
    const joined = toWeekday(ctx.day(-rng.int(minAgo, maxAgo)));
    const status = entry.status ?? EmploymentStatus.ACTIVE;
    const exit =
      status === EmploymentStatus.INACTIVE
        ? toWeekdayBack(ctx.day(-(entry.exitDaysAgo ?? 30)))
        : status === EmploymentStatus.ON_NOTICE
          ? toWeekdayBack(ctx.day(rng.int(15, 45)))
          : null;
    return { entry, key, index, joined, status, exit };
  });

  const sorted = [...drafts].sort((a, b) =>
    a.joined === b.joined ? a.index - b.index : a.joined < b.joined ? -1 : 1,
  );
  const codeByKey = new Map(sorted.map((d, i) => [d.key, formatEmployeeCode(i + 1)]));
  const byKey = new Map(drafts.map((d) => [d.key, d]));
  const activeReports = new Set(
    drafts
      .filter((d) => d.status !== EmploymentStatus.INACTIVE && d.entry.manager)
      .map((d) => d.entry.manager),
  );

  const employees: EmployeeRow[] = drafts.map((d) => {
    const { entry, key } = d;
    const id = employeeIdFor(key);
    const name = joinName(entry.first, entry.last);
    const managerDraft = entry.manager ? byKey.get(entry.manager) : undefined;
    const roles: Role[] = [];
    if (entry.admin) roles.push(Role.ADMIN);
    if (activeReports.has(key)) roles.push(Role.MANAGER);
    roles.push(Role.STAFF);
    const createdAt = ctx.clock.at(addDays(d.joined, -3), 10 * 60 + rng.int(0, 300));
    const touched = d.status !== EmploymentStatus.ACTIVE;
    const n = d.index + 1;
    const age = rng.int(23, 52);
    const birthDay = ctx.day(-(age * 365 + rng.int(0, 364)));
    return {
      id,
      employeeCode: codeByKey.get(key) ?? formatEmployeeCode(n),
      firstName: entry.first,
      lastName: entry.last,
      fullName: name,
      workEmail: `${entry.first}.${entry.last}@${DEMO_EMAIL_DOMAIN}`.toLowerCase(),
      avatarUrl: null,
      department: departmentRef(entry.dept),
      designation: designationRef(entry.designation),
      manager: managerDraft
        ? employeeRef({
            id: employeeIdFor(managerDraft.key),
            employeeCode: codeByKey.get(managerDraft.key) ?? '',
            fullName: joinName(managerDraft.entry.first, managerDraft.entry.last),
            avatarUrl: null,
          })
        : null,
      employmentType: entry.type ?? EmploymentType.FULL_TIME,
      employmentStatus: d.status,
      dateOfJoining: d.joined,
      phone: phone(n * 7 + rng.int(0, 6)),
      personalEmail: rng.chance(0.6)
        ? `${entry.first[0] ?? 'x'}${entry.last}${rng.int(10, 99)}@mail.example`.toLowerCase()
        : null,
      dateOfBirth: birthDay,
      gender: rng.chance(0.08) ? Gender.UNDISCLOSED : entry.gender,
      address: rng.chance(0.85)
        ? {
            line1: `${rng.int(2, 240)} ${rng.pick(STREETS)}`,
            line2: rng.chance(0.3) ? `Apt ${rng.int(1, 40)}` : null,
            city: rng.pick(CITIES),
            state: null,
            postalCode: String(rng.int(10000, 99999)),
            countryCode: country,
          }
        : null,
      emergencyContact: rng.chance(0.8)
        ? {
            name: `${rng.pick(CONTACT_FIRST)} ${entry.last}`,
            relationship: rng.pick(RELATIONSHIPS),
            phone: phone(n * 13 + 3),
          }
        : null,
      dateOfExit: d.exit,
      timeZone: null,
      userId: userIdFor(key),
      roles,
      workSchedule: scheduleRef(entry.schedule ?? 'general'),
      version: touched ? 2 : 1,
      createdAt,
      updatedAt: touched ? ctx.clock.at(ctx.day(-rng.int(16, 60)), 15 * 60) : createdAt,
    };
  });

  // Inactive employees left on their exit day; record the status change then.
  for (const e of employees) {
    if (e.employmentStatus === EmploymentStatus.INACTIVE && e.dateOfExit) {
      e.updatedAt = ctx.clock.at(e.dateOfExit, 18 * 60 + 45);
    }
  }

  const ceo = drafts.find((d) => d.entry.manager === null);
  return {
    employees,
    idByKey: new Map(drafts.map((d) => [d.key, employeeIdFor(d.key)])),
    foundedOn: addDays(ceo?.joined ?? ctx.day(-2190), -30),
  };
}

/** The persona ids are derived from the roster; guard against drift. */
export const PERSONA_ROSTER_KEYS = {
  admin: ADMIN_PERSONA.employeeId.slice(4),
  manager: MANAGER_PERSONA.employeeId.slice(4),
  staff: STAFF_PERSONA.employeeId.slice(4),
} as const;
