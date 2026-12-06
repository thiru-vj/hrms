import type { DepartmentId, EmployeeId } from '@hrms/domain';
import { z } from 'zod';
import { codeSchema } from '../common/code';
import { optionalIdSchema, optionalText, requiredText, versionSchema } from '../common/primitives';

/** Output = `CreateDepartmentInput`. */
export const departmentFormSchema = z.object({
  code: codeSchema,
  name: requiredText(120),
  description: optionalText(500),
  parentId: optionalIdSchema<DepartmentId>(),
  headEmployeeId: optionalIdSchema<EmployeeId>(),
});

/** Output = `UpdateDepartmentInput`. */
export const departmentUpdateSchema = departmentFormSchema.extend({ version: versionSchema });

/** Output = `AssignHeadInput`. */
export const assignHeadSchema = z.object({
  headEmployeeId: optionalIdSchema<EmployeeId>(),
  version: versionSchema,
});

export type DepartmentForm = z.input<typeof departmentFormSchema>;
