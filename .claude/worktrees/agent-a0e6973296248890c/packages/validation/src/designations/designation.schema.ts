import type { DesignationId } from '@hrms/domain';
import { z } from 'zod';
import { codeSchema } from '../common/code';
import { optionalIdSchema, requiredText, versionSchema } from '../common/primitives';

/** Output = `CreateDesignationInput`. */
export const designationFormSchema = z.object({
  code: codeSchema,
  title: requiredText(120),
  level: z.number().int('Use a whole number.').min(1, 'Level starts at 1.').max(20, 'At most 20.'),
  parentId: optionalIdSchema<DesignationId>(),
});

/** Output = `UpdateDesignationInput`. */
export const designationUpdateSchema = designationFormSchema.extend({ version: versionSchema });

export type DesignationForm = z.input<typeof designationFormSchema>;
