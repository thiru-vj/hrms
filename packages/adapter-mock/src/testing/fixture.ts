import {
  asDepartmentId,
  asDesignationId,
  asEmployeeId,
  asHolidayId,
  asScheduleAssignmentId,
  asUserId,
  asWorkScheduleId,
} from '@hrms/domain';
import type {
  CompanySettings,
  Department,
  DepartmentRef,
  Designation,
  DesignationRef,
  EmployeeRef,
  Holiday,
  HolidayId,
  Organization,
  Role,
  ScheduleAssignment,
  User,
  WorkSchedule,
} from '@hrms/domain';
import {
  ADMIN_PERSONA,
  DEMO_DATASET_SCHEMA_VERSION,
  DEMO_ORGANIZATION_ID,
  DEMO_ORGANIZATION_SLUG,
  MANAGER_PERSONA,
  STAFF_PERSONA,
} from '@hrms/mock-data';
import type { DemoDataset, EmployeeRow } from '@hrms/mock-data';

/**
 * A small, hand-written demo dataset for tests: the three personas plus four more
 * employees in two departments. Independent of the B07 generator.
 *
 * Org chart:
 * - Alex Morgan (admin, HR)            ← no manager
 *   - Sam Patel (manager, Engineering)
 *     - Jordan Lee (staff persona), Riley Chen, Taylor Brooks, Casey Diaz (Engineering)
 *   - Morgan Hale (Finance)
 *
 * Feature tests extend it by spreading: `seed: () => ({ ...createFixtureDataset(), leaveTypes: [...] })`.
 */

export const FIXTURE_TIME_ZONE = 'Asia/Kolkata';
export const FIXTURE_TODAY = '2026-12-07';
/** 10:00 local time on {@link FIXTURE_TODAY}. */
export const FIXTURE_NOW = '2026-12-07T04:30:00.000Z';
const CREATED_AT = '2025-01-01T00:00:00.000Z';

const HR: DepartmentRef = { id: asDepartmentId('dep-hr'), code: 'HR', name: 'Human Resources' };
const ENG: DepartmentRef = { id: asDepartmentId('dep-eng'), code: 'ENG', name: 'Engineering' };
const FIN: DepartmentRef = { id: asDepartmentId('dep-fin'), code: 'FIN', name: 'Finance' };

const HEAD_OF_PEOPLE: DesignationRef = {
  id: asDesignationId('des-head-people'),
  code: 'HOP',
  title: 'Head of People',
  level: 4,
};
const ENG_LEAD: DesignationRef = {
  id: asDesignationId('des-eng-lead'),
  code: 'ENGL',
  title: 'Engineering Lead',
  level: 3,
};
const ENGINEER: DesignationRef = {
  id: asDesignationId('des-engineer'),
  code: 'SWE',
  title: 'Software Engineer',
  level: 2,
};
const ACCOUNTANT: DesignationRef = {
  id: asDesignationId('des-accountant'),
  code: 'ACC',
  title: 'Accountant',
  level: 2,
};

interface PersonSpec {
  key: string;
  firstName: string;
  lastName: string;
  department: DepartmentRef;
  designation: DesignationRef;
  manager: string | null;
  roles: Role[];
  joined: string;
}

const PEOPLE: readonly PersonSpec[] = [
  {
    key: 'alex-morgan',
    firstName: 'Alex',
    lastName: 'Morgan',
    department: HR,
    designation: HEAD_OF_PEOPLE,
    manager: null,
    roles: ADMIN_PERSONA.roles,
    joined: '2019-04-01',
  },
  {
    key: 'sam-patel',
    firstName: 'Sam',
    lastName: 'Patel',
    department: ENG,
    designation: ENG_LEAD,
    manager: 'alex-morgan',
    roles: MANAGER_PERSONA.roles,
    joined: '2020-06-15',
  },
  {
    key: 'jordan-lee',
    firstName: 'Jordan',
    lastName: 'Lee',
    department: ENG,
    designation: ENGINEER,
    manager: 'sam-patel',
    roles: STAFF_PERSONA.roles,
    joined: '2023-02-01',
  },
  {
    key: 'riley-chen',
    firstName: 'Riley',
    lastName: 'Chen',
    department: ENG,
    designation: ENGINEER,
    manager: 'sam-patel',
    roles: ['STAFF'],
    joined: '2022-09-12',
  },
  {
    key: 'taylor-brooks',
    firstName: 'Taylor',
    lastName: 'Brooks',
    department: ENG,
    designation: ENGINEER,
    manager: 'sam-patel',
    roles: ['STAFF'],
    joined: '2024-01-08',
  },
  {
    key: 'casey-diaz',
    firstName: 'Casey',
    lastName: 'Diaz',
    department: ENG,
    designation: ENGINEER,
    manager: 'sam-patel',
    roles: ['STAFF'],
    joined: '2021-11-01',
  },
  {
    key: 'morgan-hale',
    firstName: 'Morgan',
    lastName: 'Hale',
    department: FIN,
    designation: ACCOUNTANT,
    manager: 'alex-morgan',
    roles: ['STAFF'],
    joined: '2021-03-22',
  },
];

function refOf(spec: PersonSpec, index: number): EmployeeRef {
  return {
    id: asEmployeeId(`emp-${spec.key}`),
    employeeCode: `EMP-${String(index + 1).padStart(5, '0')}`,
    fullName: `${spec.firstName} ${spec.lastName}`,
    avatarUrl: null,
  };
}

function buildEmployees(): EmployeeRow[] {
  const refs = new Map(PEOPLE.map((p, i) => [p.key, refOf(p, i)]));
  return PEOPLE.map((p, i) => {
    const ref = refOf(p, i);
    return {
      ...ref,
      firstName: p.firstName,
      lastName: p.lastName,
      workEmail: `${p.firstName}.${p.lastName}@lumenworks.demo`.toLowerCase(),
      department: p.department,
      designation: p.designation,
      manager: p.manager ? (refs.get(p.manager) ?? null) : null,
      employmentType: 'FULL_TIME',
      employmentStatus: 'ACTIVE',
      dateOfJoining: p.joined,
      version: 1,
      createdAt: CREATED_AT,
      updatedAt: CREATED_AT,
      phone: null,
      personalEmail: null,
      dateOfBirth: null,
      gender: null,
      address: null,
      emergencyContact: null,
      dateOfExit: null,
      timeZone: null,
      userId: asUserId(`usr-${p.key}`),
      roles: [...p.roles],
      workSchedule: null,
    };
  });
}

function buildUsers(employees: readonly EmployeeRow[]): User[] {
  return employees.map((e) => ({
    id: e.userId ?? asUserId(`usr-${e.id}`),
    organizationId: DEMO_ORGANIZATION_ID,
    employeeId: e.id,
    email: e.workEmail,
    displayName: e.fullName,
    roles: [...e.roles],
    status: 'ACTIVE',
    lastLoginAt: null,
    version: 1,
  }));
}

function buildDepartments(employees: readonly EmployeeRow[]): Department[] {
  const heads: Record<string, string> = {
    HR: 'emp-alex-morgan',
    ENG: 'emp-sam-patel',
    FIN: 'emp-alex-morgan',
  };
  return [HR, ENG, FIN].map((d) => {
    const head = employees.find((e) => e.id === heads[d.code]);
    return {
      ...d,
      description: null,
      parent: null,
      head: head
        ? { id: head.id, employeeCode: head.employeeCode, fullName: head.fullName, avatarUrl: null }
        : null,
      memberCount: employees.filter((e) => e.department?.id === d.id).length,
      status: 'ACTIVE',
      version: 1,
      createdAt: CREATED_AT,
      updatedAt: CREATED_AT,
    };
  });
}

function buildDesignations(employees: readonly EmployeeRow[]): Designation[] {
  return [HEAD_OF_PEOPLE, ENG_LEAD, ENGINEER, ACCOUNTANT].map((d) => ({
    ...d,
    parent: null,
    employeeCount: employees.filter((e) => e.designation?.id === d.id).length,
    status: 'ACTIVE',
    version: 1,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
  }));
}

/** A fresh fixture dataset (new objects on every call). */
export function createFixtureDataset(overrides: Partial<DemoDataset> = {}): DemoDataset {
  const organization: Organization = {
    id: DEMO_ORGANIZATION_ID,
    name: 'Lumen Works — Demo',
    slug: DEMO_ORGANIZATION_SLUG,
    timeZone: FIXTURE_TIME_ZONE,
    countryCode: 'IN',
    leaveYearStartMonth: 1,
    status: 'ACTIVE',
  };
  const settings: CompanySettings = {
    organizationId: organization.id,
    name: organization.name,
    timeZone: organization.timeZone,
    countryCode: organization.countryCode,
    leaveYearStartMonth: 1,
    weekendDays: [6, 7],
    workweek: [1, 2, 3, 4, 5],
    weekStartsOn: 1,
    defaultScheduleId: null,
    approvalPolicy: { subject: 'LEAVE', steps: ['REPORTING_MANAGER', 'ORG_ADMIN'] },
    version: 1,
  };
  const employees = buildEmployees();
  return {
    meta: {
      schemaVersion: DEMO_DATASET_SCHEMA_VERSION,
      seed: 0,
      generatedFor: FIXTURE_TODAY,
      timeZone: FIXTURE_TIME_ZONE,
    },
    organization,
    settings,
    users: buildUsers(employees),
    employees,
    departments: buildDepartments(employees),
    designations: buildDesignations(employees),
    schedules: [],
    scheduleAssignments: [],
    holidays: [],
    attendance: [],
    corrections: [],
    leaveTypes: [],
    leavePolicies: [],
    leaveBalances: [],
    leaveLedger: [],
    leaveRequests: [],
    notifications: [],
    auditLogs: [],
    sessions: [],
    sequences: { employeeCode: employees.length },
    ...overrides,
  };
}

/** Ids used by the fixture, for assertions. */
export const FIXTURE_IDS = {
  departments: { hr: HR.id, engineering: ENG.id, finance: FIN.id },
  employees: {
    admin: ADMIN_PERSONA.employeeId,
    manager: MANAGER_PERSONA.employeeId,
    staff: STAFF_PERSONA.employeeId,
    rileyChen: asEmployeeId('emp-riley-chen'),
    taylorBrooks: asEmployeeId('emp-taylor-brooks'),
    caseyDiaz: asEmployeeId('emp-casey-diaz'),
    morganHale: asEmployeeId('emp-morgan-hale'),
  },
} as const;

// ---------------------------------------------------------------------------------------
// Group B (B15–B17: departments, designations, holidays, schedules). Opt-in extras, not
// part of the default dataset: `createFixtureDataset(fixtureOrgExtras())`.
// ---------------------------------------------------------------------------------------

/** Ids of the group B extras. */
export const FIXTURE_ORG_IDS = {
  schedules: { general: asWorkScheduleId('sch-general'), early: asWorkScheduleId('sch-early') },
  holidays: { yearEnd: asHolidayId('hol-2026-12-24'), newYear: asHolidayId('hol-2027-01-01') },
} as const;

/**
 * Two schedules (General = default with everyone on it; Early unassigned), matching
 * assignments, three holidays around {@link FIXTURE_TODAY}, and the settings pointer.
 */
export function fixtureOrgExtras(
  base: DemoDataset = createFixtureDataset(),
): Pick<DemoDataset, 'schedules' | 'scheduleAssignments' | 'holidays' | 'employees' | 'settings'> {
  const general: WorkSchedule = {
    id: FIXTURE_ORG_IDS.schedules.general,
    name: 'General',
    startTime: '09:30',
    endTime: '18:30',
    graceMinutes: 10,
    workingDays: [1, 2, 3, 4, 5],
    isDefault: true,
    assignedCount: base.employees.length,
    version: 1,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
  };
  const early: WorkSchedule = {
    ...general,
    id: FIXTURE_ORG_IDS.schedules.early,
    name: 'Early',
    startTime: '07:00',
    endTime: '16:00',
    isDefault: false,
    assignedCount: 0,
  };
  const ref = { id: general.id, name: general.name };
  const holiday = (id: HolidayId, date: string, name: string): Holiday => ({
    id,
    date,
    name,
    type: 'PUBLIC',
    description: null,
    version: 1,
  });
  return {
    schedules: [general, early],
    scheduleAssignments: base.employees.map((e): ScheduleAssignment => ({
      id: asScheduleAssignmentId(`sca-${e.id}`),
      employeeId: e.id,
      schedule: ref,
      effectiveFrom: e.dateOfJoining,
      effectiveTo: null,
    })),
    holidays: [
      holiday(asHolidayId('hol-2026-08-14'), '2026-08-14', 'Community Day'),
      holiday(FIXTURE_ORG_IDS.holidays.yearEnd, '2026-12-24', 'Year-end Holiday'),
      holiday(FIXTURE_ORG_IDS.holidays.newYear, '2027-01-01', "New Year's Day"),
    ],
    employees: base.employees.map((e) => ({ ...e, workSchedule: ref })),
    settings: { ...base.settings, defaultScheduleId: general.id },
  };
}
