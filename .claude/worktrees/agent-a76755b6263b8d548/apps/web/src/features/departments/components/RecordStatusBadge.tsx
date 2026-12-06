import type { RecordStatus } from '@hrms/domain';
import { StatusBadge, type BadgeTone } from '@hrms/ui-web';
import { CircleCheck, CircleMinus, type LucideIcon } from 'lucide-react';

export const RECORD_STATUS_LABEL: Readonly<Record<RecordStatus, string>> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
};

export const RECORD_STATUS_TONE: Readonly<Record<RecordStatus, BadgeTone>> = {
  ACTIVE: 'success',
  INACTIVE: 'muted',
};

export const RECORD_STATUS_ICON: Readonly<Record<RecordStatus, LucideIcon>> = {
  ACTIVE: CircleCheck,
  INACTIVE: CircleMinus,
};

export const RECORD_STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
] as const satisfies readonly { value: RecordStatus; label: string }[];

/** Active / Inactive pill for reference data (departments, designations). */
export function RecordStatusBadge({ status }: { status: RecordStatus }) {
  return (
    <StatusBadge
      tone={RECORD_STATUS_TONE[status]}
      label={RECORD_STATUS_LABEL[status]}
      icon={RECORD_STATUS_ICON[status]}
    />
  );
}
