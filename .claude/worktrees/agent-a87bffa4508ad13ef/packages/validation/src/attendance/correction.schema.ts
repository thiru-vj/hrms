import { z } from 'zod';
import {
  emptyToNull,
  isoDateSchema,
  optionalLocalTimeSchema,
  requiredText,
  timeIsAfter,
  versionSchema,
} from '../common/primitives';

/**
 * Attendance correction request (B19). Times are wall-clock times on `workDate` in the
 * employee's zone; overnight corrections are not supported in v1.
 * Output = `CreateCorrectionInput`.
 */
export const correctionRequestSchema = z
  .object({
    workDate: isoDateSchema,
    checkInTime: optionalLocalTimeSchema,
    checkOutTime: optionalLocalTimeSchema,
    reason: requiredText(500),
  })
  .refine((v) => v.checkInTime !== null || v.checkOutTime !== null, {
    error: 'Enter a check-in or a check-out time.',
    path: ['checkInTime'],
  })
  .refine(
    (v) =>
      v.checkInTime === null ||
      v.checkOutTime === null ||
      timeIsAfter(v.checkOutTime, v.checkInTime),
    { error: 'Check-out must be after check-in.', path: ['checkOutTime'] },
  );

/** Reviewer decision on a correction. Reject requires a comment. */
export const correctionDecisionSchema = z
  .object({
    decision: z.enum(['APPROVE', 'REJECT']),
    comment: z.string().trim().max(500, 'At most 500 characters.').nullish().transform(emptyToNull),
    version: versionSchema,
  })
  .refine((v) => v.decision === 'APPROVE' || v.comment !== null, {
    error: 'A comment is required to reject.',
    path: ['comment'],
  });

export type CorrectionRequestForm = z.input<typeof correctionRequestSchema>;
export type CorrectionDecisionForm = z.input<typeof correctionDecisionSchema>;
