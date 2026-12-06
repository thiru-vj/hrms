import type { EmploymentStatus, EmploymentType, Gender } from '@hrms/domain';
import { EMPLOYMENT_STATUSES, EMPLOYMENT_TYPES, GENDERS } from '@hrms/domain';
import type { BadgeTone } from '@hrms/ui-web';
import { CircleCheck, CircleSlash, CircleX, Hourglass, type LucideIcon } from 'lucide-react';

export const EMPLOYMENT_STATUS_LABEL: Record<EmploymentStatus, string> = {
  ACTIVE: 'Active',
  ON_NOTICE: 'On notice',
  INACTIVE: 'Inactive',
  TERMINATED: 'Terminated',
};

export const EMPLOYMENT_STATUS_TONE: Record<EmploymentStatus, BadgeTone> = {
  ACTIVE: 'success',
  ON_NOTICE: 'warning',
  INACTIVE: 'muted',
  TERMINATED: 'danger',
};

/** Status icons, so color is never the only signal. */
export const EMPLOYMENT_STATUS_ICON: Record<EmploymentStatus, LucideIcon> = {
  ACTIVE: CircleCheck,
  ON_NOTICE: Hourglass,
  INACTIVE: CircleSlash,
  TERMINATED: CircleX,
};

export const EMPLOYMENT_TYPE_LABEL: Record<EmploymentType, string> = {
  FULL_TIME: 'Full time',
  PART_TIME: 'Part time',
  CONTRACT: 'Contract',
  INTERN: 'Intern',
};

export const GENDER_LABEL: Record<Gender, string> = {
  FEMALE: 'Female',
  MALE: 'Male',
  NON_BINARY: 'Non-binary',
  UNDISCLOSED: 'Prefer not to say',
};

export const EMPLOYMENT_STATUS_OPTIONS = EMPLOYMENT_STATUSES.map((value) => ({
  value,
  label: EMPLOYMENT_STATUS_LABEL[value],
}));

export const EMPLOYMENT_TYPE_OPTIONS = EMPLOYMENT_TYPES.map((value) => ({
  value,
  label: EMPLOYMENT_TYPE_LABEL[value],
}));

export const GENDER_OPTIONS = GENDERS.map((value) => ({ value, label: GENDER_LABEL[value] }));

/** Still counted as working (the "Deactivate" action applies). */
export function isWorkingStatus(status: EmploymentStatus): boolean {
  return status === 'ACTIVE' || status === 'ON_NOTICE';
}
