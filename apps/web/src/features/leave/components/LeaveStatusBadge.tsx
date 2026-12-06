import type { LeaveStatus } from '@hrms/domain';
import { StatusBadge } from '@hrms/ui-web';
import { LEAVE_STATUS_ICON, LEAVE_STATUS_LABEL, LEAVE_STATUS_TONE } from '../leave-format';

export function LeaveStatusBadge({ status }: { status: LeaveStatus }) {
  return (
    <StatusBadge
      tone={LEAVE_STATUS_TONE[status]}
      label={LEAVE_STATUS_LABEL[status]}
      icon={LEAVE_STATUS_ICON[status]}
    />
  );
}
