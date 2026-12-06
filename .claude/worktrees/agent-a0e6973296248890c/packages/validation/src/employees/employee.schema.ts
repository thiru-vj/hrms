import { EmploymentStatus, EmploymentType, Gender, Role } from '@hrms/domain';
import type { DepartmentId, DesignationId, EmployeeId, WorkScheduleId } from '@hrms/domain';
import { z } from 'zod';
import {
  addressSchema,
  emailSchema,
  emergencyContactSchema,
  isoDateSchema,
  optionalEmailSchema,
  optionalIdSchema,
  optionalIsoDateSchema,
  optionalPhoneSchema,
  optionalTimeZoneSchema,
  requiredText,
  versionSchema,
} from '../common/primitives';

export const rolesSchema = z
  .array(z.enum(Role))
  .min(1, 'Choose at least one role.')
  .refine((roles) => new Set(roles).size === roles.length, 'Each role can be chosen once.');

/** Shared fields of create and update (personal + employment). */
const employeeFields = {
  firstName: requiredText(80),
  lastName: requiredText(80),
  workEmail: emailSchema,
  personalEmail: optionalEmailSchema,
  phone: optionalPhoneSchema,
  dateOfBirth: optionalIsoDateSchema,
  gender: z
    .enum(Gender)
    .nullish()
    .transform((v) => v ?? null),
  address: addressSchema.nullable(),
  emergencyContact: emergencyContactSchema.nullable(),
  departmentId: optionalIdSchema<DepartmentId>(),
  designationId: optionalIdSchema<DesignationId>(),
  employmentType: z.enum(EmploymentType),
  dateOfJoining: isoDateSchema,
  timeZone: optionalTimeZoneSchema,
};

function birthBeforeJoining(v: { dateOfBirth: string | null; dateOfJoining: string }): boolean {
  return v.dateOfBirth === null || v.dateOfBirth < v.dateOfJoining;
}
const BIRTH_ISSUE = {
  error: 'Date of birth must be before the joining date.',
  path: ['dateOfBirth'],
};

/** Multi-section create form (Personal, Employment, Reporting, Access). Output = `CreateEmployeeInput`. */
export const employeeCreateSchema = z
  .object({
    ...employeeFields,
    reportingManagerId: optionalIdSchema<EmployeeId>(),
    workScheduleId: optionalIdSchema<WorkScheduleId>(),
    roles: rolesSchema,
  })
  .refine(birthBeforeJoining, BIRTH_ISSUE);

/** Edit form. Output = `UpdateEmployeeInput` (manager and roles have their own actions). */
export const employeeUpdateSchema = z
  .object({ ...employeeFields, version: versionSchema })
  .refine(birthBeforeJoining, BIRTH_ISSUE);

/** Deactivation dialog (confirmation + exit date). Output = `DeactivateEmployeeInput`. */
export const employeeDeactivateSchema = z.object({
  exitDate: isoDateSchema,
  status: z.enum([
    EmploymentStatus.ON_NOTICE,
    EmploymentStatus.INACTIVE,
    EmploymentStatus.TERMINATED,
  ]),
  reason: requiredText(500),
  version: versionSchema,
});

/** Output = `AssignManagerInput`. */
export const assignManagerSchema = z.object({
  managerId: optionalIdSchema<EmployeeId>(),
  version: versionSchema,
});

/** Output = `AssignRolesInput`. */
export const assignRolesSchema = z.object({
  roles: rolesSchema,
  version: versionSchema,
});

export type EmployeeCreateForm = z.input<typeof employeeCreateSchema>;
export type EmployeeUpdateForm = z.input<typeof employeeUpdateSchema>;
export type EmployeeDeactivateForm = z.input<typeof employeeDeactivateSchema>;
