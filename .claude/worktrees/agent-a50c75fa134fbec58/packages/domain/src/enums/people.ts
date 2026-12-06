/** Coarse roles. Code checks permissions, never role names (doc 07 §1). */
export const Role = { ADMIN: 'ADMIN', MANAGER: 'MANAGER', STAFF: 'STAFF' } as const;
export type Role = (typeof Role)[keyof typeof Role];
export const ROLES: readonly Role[] = Object.values(Role);

export const EmploymentStatus = {
  ACTIVE: 'ACTIVE',
  ON_NOTICE: 'ON_NOTICE',
  INACTIVE: 'INACTIVE',
  TERMINATED: 'TERMINATED',
} as const;
export type EmploymentStatus = (typeof EmploymentStatus)[keyof typeof EmploymentStatus];
export const EMPLOYMENT_STATUSES: readonly EmploymentStatus[] = Object.values(EmploymentStatus);

export const EmploymentType = {
  FULL_TIME: 'FULL_TIME',
  PART_TIME: 'PART_TIME',
  CONTRACT: 'CONTRACT',
  INTERN: 'INTERN',
} as const;
export type EmploymentType = (typeof EmploymentType)[keyof typeof EmploymentType];
export const EMPLOYMENT_TYPES: readonly EmploymentType[] = Object.values(EmploymentType);

export const Gender = {
  FEMALE: 'FEMALE',
  MALE: 'MALE',
  NON_BINARY: 'NON_BINARY',
  UNDISCLOSED: 'UNDISCLOSED',
} as const;
export type Gender = (typeof Gender)[keyof typeof Gender];
export const GENDERS: readonly Gender[] = Object.values(Gender);

/** `user_accounts.status` (doc 04). Only ACTIVE can log in. */
export const UserStatus = {
  PENDING_ACTIVATION: 'PENDING_ACTIVATION',
  ACTIVE: 'ACTIVE',
  LOCKED: 'LOCKED',
  DISABLED: 'DISABLED',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];
export const USER_STATUSES: readonly UserStatus[] = Object.values(UserStatus);

/** Status of reference data that is deactivated, never deleted (departments, designations, leave types). */
export const RecordStatus = { ACTIVE: 'ACTIVE', INACTIVE: 'INACTIVE' } as const;
export type RecordStatus = (typeof RecordStatus)[keyof typeof RecordStatus];
export const RECORD_STATUSES: readonly RecordStatus[] = Object.values(RecordStatus);

export const OrganizationStatus = { ACTIVE: 'ACTIVE', SUSPENDED: 'SUSPENDED' } as const;
export type OrganizationStatus = (typeof OrganizationStatus)[keyof typeof OrganizationStatus];

/** The three demo personas (doc 11 §5). */
export const PersonaKey = { ADMIN: 'admin', MANAGER: 'manager', STAFF: 'staff' } as const;
export type PersonaKey = (typeof PersonaKey)[keyof typeof PersonaKey];
export const PERSONA_KEYS: readonly PersonaKey[] = Object.values(PersonaKey);
