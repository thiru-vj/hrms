import { asEmployeeId, asOrganizationId, asUserId } from '@hrms/domain';
import type { DemoPersona, OrganizationId, PersonaKey } from '@hrms/domain';

/** The single demo organization. IDs are stable so links and tests survive regeneration. */
export const DEMO_ORGANIZATION_ID: OrganizationId = asOrganizationId('org-lumen');
export const DEMO_ORGANIZATION_SLUG = 'lumen-works';

export const ADMIN_PERSONA: DemoPersona = {
  key: 'admin',
  userId: asUserId('usr-alex-morgan'),
  employeeId: asEmployeeId('emp-alex-morgan'),
  displayName: 'Alex Morgan',
  email: 'alex.morgan@lumenworks.example',
  role: 'ADMIN',
  roles: ['ADMIN', 'MANAGER', 'STAFF'],
  jobTitle: 'Head of People',
  departmentName: 'Human Resources',
  description: 'Runs HR for the whole company: people, policies, holidays and reports.',
  highlights: [
    'See the company dashboard and attendance trends',
    'Add an employee or change a reporting line',
    'Edit leave policies and the holiday calendar',
    'Export reports',
  ],
  avatarInitials: 'AM',
};

export const MANAGER_PERSONA: DemoPersona = {
  key: 'manager',
  userId: asUserId('usr-sam-patel'),
  employeeId: asEmployeeId('emp-sam-patel'),
  displayName: 'Sam Patel',
  email: 'sam.patel@lumenworks.example',
  role: 'MANAGER',
  roles: ['MANAGER', 'STAFF'],
  jobTitle: 'Engineering Lead',
  departmentName: 'Engineering',
  description: 'Leads the Engineering team and approves their leave and corrections.',
  highlights: [
    'Approve or reject pending leave requests',
    'Check who is in today on the team board',
    'Review attendance corrections',
    'Apply for your own leave',
  ],
  avatarInitials: 'SP',
};

export const STAFF_PERSONA: DemoPersona = {
  key: 'staff',
  userId: asUserId('usr-jordan-lee'),
  employeeId: asEmployeeId('emp-jordan-lee'),
  displayName: 'Jordan Lee',
  email: 'jordan.lee@lumenworks.example',
  role: 'STAFF',
  roles: ['STAFF'],
  jobTitle: 'Software Engineer',
  departmentName: 'Engineering',
  description: 'A software engineer on Sam Patel’s team.',
  highlights: [
    'Check in and out',
    'Apply for leave and watch it move through approval',
    'See your balances and attendance history',
    'Update your profile',
  ],
  avatarInitials: 'JL',
};

/** Login-card order: Admin, Manager, Staff. */
export const DEMO_PERSONAS: readonly DemoPersona[] = [
  ADMIN_PERSONA,
  MANAGER_PERSONA,
  STAFF_PERSONA,
];

export const DEMO_PERSONA_BY_KEY: Readonly<Record<PersonaKey, DemoPersona>> = {
  admin: ADMIN_PERSONA,
  manager: MANAGER_PERSONA,
  staff: STAFF_PERSONA,
};

/** Sam Patel is Jordan Lee's reporting manager (the generator must keep this). */
export const STAFF_MANAGER_ID = MANAGER_PERSONA.employeeId;
