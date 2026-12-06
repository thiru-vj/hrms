import type {
  ApprovalStep,
  ApprovalStepStatus,
  ApproverType,
  LeaveSession,
  LeaveStatus,
} from '@hrms/domain';
import { formatDate, formatDayCount } from '@hrms/shared-utils';
import type { BadgeTone } from '@hrms/ui-web';
import {
  Ban,
  CircleCheck,
  CircleDashed,
  CircleSlash,
  CircleX,
  Clock,
  SkipForward,
  type LucideIcon,
} from 'lucide-react';

/** Status → badge tone, label and icon (color is never the only signal, doc 08 §4). */
export const LEAVE_STATUS_TONE: Record<LeaveStatus, BadgeTone> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
  CANCELLED: 'muted',
};

export const LEAVE_STATUS_LABEL: Record<LeaveStatus, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
};

export const LEAVE_STATUS_ICON: Record<LeaveStatus, LucideIcon> = {
  PENDING: Clock,
  APPROVED: CircleCheck,
  REJECTED: CircleX,
  CANCELLED: Ban,
};

export const STEP_STATUS_LABEL: Record<ApprovalStepStatus, string> = {
  WAITING: 'Waiting',
  PENDING: 'Awaiting decision',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  SKIPPED: 'Skipped',
  CANCELLED: 'Not needed',
};

export const STEP_STATUS_TONE: Record<ApprovalStepStatus, BadgeTone> = {
  WAITING: 'neutral',
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
  SKIPPED: 'muted',
  CANCELLED: 'muted',
};

export const STEP_STATUS_ICON: Record<ApprovalStepStatus, LucideIcon> = {
  WAITING: CircleDashed,
  PENDING: Clock,
  APPROVED: CircleCheck,
  REJECTED: CircleX,
  SKIPPED: SkipForward,
  CANCELLED: CircleSlash,
};

export const APPROVER_TYPE_LABEL: Record<ApproverType, string> = {
  REPORTING_MANAGER: 'Reporting manager',
  ORG_ADMIN: 'HR / Admin',
};

export const SESSION_LABEL: Record<LeaveSession, string> = {
  FULL: 'Full day',
  FIRST_HALF: 'First half (morning)',
  SECOND_HALF: 'Second half (afternoon)',
};

/** `"2 days"`, `"0.5 day"` */
export function formatLeaveDays(days: number): string {
  return formatDayCount(days);
}

const shortDate = (date: string) => formatDate(date, { style: 'medium' });

/** `"Dec 14, 2026"` or `"Dec 14, 2026 – Dec 15, 2026"`, with half-day markers. */
export function formatLeaveRange(request: {
  startDate: string;
  endDate: string;
  startSession: LeaveSession;
  endSession: LeaveSession;
}): string {
  const half = (session: LeaveSession) =>
    session === 'FIRST_HALF' ? ' (AM)' : session === 'SECOND_HALF' ? ' (PM)' : '';
  if (request.startDate === request.endDate) {
    return `${shortDate(request.startDate)}${half(request.startSession)}`;
  }
  return `${shortDate(request.startDate)}${half(request.startSession)} – ${shortDate(request.endDate)}${half(request.endSession)}`;
}

/** Who acts (or acted) on a step, in words. */
export function stepActorLabel(step: ApprovalStep): string {
  if (step.actedBy) return step.actedBy.name;
  if (step.assignedApprover) return step.assignedApprover.name;
  return step.approverType === 'ORG_ADMIN' ? 'Any HR admin' : 'No manager';
}
