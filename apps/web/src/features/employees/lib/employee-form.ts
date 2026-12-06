import { zodResolver } from '@hookform/resolvers/zod';
import type { CreateEmployeeInput, UpdateEmployeeInput } from '@hrms/data-access';
import type { Employee, EmployeeId, EmploymentType, Role } from '@hrms/domain';
import {
  employeeCreateSchema,
  employeeUpdateSchema,
  optionalIdSchema,
  rolesSchema,
} from '@hrms/validation';
import type { FieldErrors, Resolver } from 'react-hook-form';
import { z } from 'zod';
import {
  BLANK_ADDRESS,
  BLANK_EMERGENCY_CONTACT,
  addressToForm,
  emergencyContactToForm,
  normalizeOptionalGroups,
  type AddressFormValues,
  type EmergencyContactFormValues,
} from './contact-form';

/** What the employee form holds: plain strings for inputs, `''` for "none". */
export interface EmployeeFormValues {
  firstName: string;
  lastName: string;
  workEmail: string;
  personalEmail: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  address: AddressFormValues;
  emergencyContact: EmergencyContactFormValues;
  departmentId: string;
  designationId: string;
  employmentType: EmploymentType;
  dateOfJoining: string;
  timeZone: string;
  reportingManagerId: string;
  workScheduleId: string;
  roles: Role[];
}

export interface EditEmployeeFormValues extends EmployeeFormValues {
  version: number;
}

/** Reporting and access, which the edit page saves through their own endpoints. */
export interface EmployeeAccessOutput {
  reportingManagerId: EmployeeId | null;
  roles: Role[];
}

export type EditEmployeeOutput = UpdateEmployeeInput & EmployeeAccessOutput;

const normalize = (values: unknown) => normalizeOptionalGroups(values, ['gender']);

export function blankEmployeeForm(today: string): EmployeeFormValues {
  return {
    firstName: '',
    lastName: '',
    workEmail: '',
    personalEmail: '',
    phone: '',
    dateOfBirth: '',
    gender: '',
    address: { ...BLANK_ADDRESS },
    emergencyContact: { ...BLANK_EMERGENCY_CONTACT },
    departmentId: '',
    designationId: '',
    employmentType: 'FULL_TIME',
    dateOfJoining: today,
    timeZone: '',
    reportingManagerId: '',
    workScheduleId: '',
    roles: ['STAFF'],
  };
}

export function employeeToForm(employee: Employee): EditEmployeeFormValues {
  return {
    firstName: employee.firstName,
    lastName: employee.lastName,
    workEmail: employee.workEmail,
    personalEmail: employee.personalEmail ?? '',
    phone: employee.phone ?? '',
    dateOfBirth: employee.dateOfBirth ?? '',
    gender: employee.gender ?? '',
    address: addressToForm(employee.address),
    emergencyContact: emergencyContactToForm(employee.emergencyContact),
    departmentId: employee.department?.id ?? '',
    designationId: employee.designation?.id ?? '',
    employmentType: employee.employmentType,
    dateOfJoining: employee.dateOfJoining,
    timeZone: employee.timeZone ?? '',
    reportingManagerId: employee.manager?.id ?? '',
    workScheduleId: employee.workSchedule?.id ?? '',
    roles: [...employee.roles],
    version: employee.version,
  };
}

/** Create form: `employeeCreateSchema` after blank groups become `null`. */
export const createEmployeeResolver = zodResolver(
  z.preprocess(normalize, employeeCreateSchema) as unknown as typeof employeeCreateSchema,
) as unknown as Resolver<EmployeeFormValues, unknown, CreateEmployeeInput>;

const updateResolver = zodResolver(
  z.preprocess(normalize, employeeUpdateSchema) as unknown as typeof employeeUpdateSchema,
) as unknown as Resolver<EditEmployeeFormValues, unknown, UpdateEmployeeInput>;

const accessResolver = zodResolver(
  z.object({ reportingManagerId: optionalIdSchema<EmployeeId>(), roles: rolesSchema }),
) as unknown as Resolver<EditEmployeeFormValues, unknown, EmployeeAccessOutput>;

/**
 * Edit form: the profile part validates with `employeeUpdateSchema`, reporting and access
 * with their own rules (they are saved by `assignManager` / `assignRoles`).
 */
export const editEmployeeResolver: Resolver<
  EditEmployeeFormValues,
  unknown,
  EditEmployeeOutput
> = async (values, context, options) => {
  const [main, access] = await Promise.all([
    updateResolver(values, context, options),
    accessResolver(values, context, options),
  ]);
  const errors = { ...main.errors, ...access.errors } as FieldErrors<EditEmployeeFormValues>;
  if (Object.keys(errors).length > 0) return { values: {}, errors };
  return {
    values: { ...(main.values as UpdateEmployeeInput), ...(access.values as EmployeeAccessOutput) },
    errors: {},
  };
};

/** Form fields the server may put errors on (others go to the form's root message). */
export const EMPLOYEE_FORM_FIELDS = [
  'firstName',
  'lastName',
  'workEmail',
  'personalEmail',
  'phone',
  'dateOfBirth',
  'gender',
  'departmentId',
  'designationId',
  'employmentType',
  'dateOfJoining',
  'timeZone',
  'reportingManagerId',
  'workScheduleId',
  'roles',
  'address.line1',
  'address.city',
  'address.countryCode',
  'emergencyContact.name',
  'emergencyContact.relationship',
  'emergencyContact.phone',
] as const;
