import { LeaveSession, assertValidLeaveSpan, isDomainError } from '@hrms/domain';
import type { LeaveSpan, LeaveTypeId } from '@hrms/domain';
import { isIsoDate } from '@hrms/shared-utils';
import { z } from 'zod';
import {
  emptyToNull,
  halfDayStepSchema,
  idSchema,
  isoDateSchema,
  optionalText,
  requiredText,
  versionSchema,
} from '../common/primitives';

/**
 * Date + session rules, shared with the domain (`assertValidLeaveSpan`):
 * end ≥ start; a single day uses the same session at both ends; a multi-day leave starts
 * FULL or SECOND_HALF and ends FULL or FIRST_HALF.
 */
function checkSpan(span: LeaveSpan, ctx: z.RefinementCtx): void {
  if (!isIsoDate(span.startDate) || !isIsoDate(span.endDate)) return;
  try {
    assertValidLeaveSpan(span);
  } catch (error) {
    if (!isDomainError(error)) throw error;
    ctx.addIssue({ code: 'custom', message: error.message, path: [error.field ?? 'endDate'] });
  }
}

const spanFields = {
  leaveTypeId: idSchema<LeaveTypeId>(),
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  startSession: z.enum(LeaveSession),
  endSession: z.enum(LeaveSession),
};

/** Live preview while typing. Output = `LeavePreviewInput`. */
export const leavePreviewSchema = z.object(spanFields).superRefine(checkSpan);

/** Apply-leave drawer. Output = `LeaveApplicationInput`. */
export const leaveApplicationSchema = z
  .object({ ...spanFields, reason: requiredText(1000) })
  .superRefine(checkSpan);

const commentSchema = z
  .string()
  .trim()
  .max(1000, 'At most 1000 characters.')
  .nullish()
  .transform(emptyToNull);

/** Approve / reject dialog (doc 08 §4: reject requires a comment). */
export const leaveDecisionSchema = z
  .object({
    decision: z.enum(['APPROVE', 'REJECT']),
    comment: commentSchema,
  })
  .refine((v) => v.decision === 'APPROVE' || v.comment !== null, {
    error: 'A comment is required to reject a request.',
    path: ['comment'],
  });

/** Output = `ApproveLeaveInput`. */
export const approveLeaveSchema = z.object({ comment: commentSchema, version: versionSchema });

/** Output = `RejectLeaveInput`. */
export const rejectLeaveSchema = z.object({
  comment: requiredText(1000),
  version: versionSchema,
});

/** Output = `CancelLeaveInput`. */
export const cancelLeaveSchema = z.object({ reason: optionalText(1000), version: versionSchema });

/** Admin balance adjustment. Output = `AdjustBalanceInput`. */
export const adjustBalanceSchema = z.object({
  delta: halfDayStepSchema.refine((n) => n !== 0, 'Adjustment cannot be zero.'),
  note: requiredText(500),
  version: versionSchema,
});

export type LeaveApplicationForm = z.input<typeof leaveApplicationSchema>;
export type LeaveDecisionForm = z.input<typeof leaveDecisionSchema>;
export type LeaveDecision = z.output<typeof leaveDecisionSchema>;
