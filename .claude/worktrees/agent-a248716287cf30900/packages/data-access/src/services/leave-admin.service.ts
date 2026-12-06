import type {
  AccrualMethod,
  IsoDate,
  LeavePolicy,
  LeavePolicyId,
  LeaveType,
  LeaveTypeId,
  RecordStatus,
} from '@hrms/domain';
import type { VersionInput } from './shared';

export interface CreateLeaveTypeInput {
  code: string;
  name: string;
  description: string | null;
  isPaid: boolean;
  requiresBalance: boolean;
  allowHalfDay: boolean;
}

export interface UpdateLeaveTypeInput extends CreateLeaveTypeInput, VersionInput {}

/** Leave type administration (`leave:policy:manage`). */
export interface LeaveTypeService {
  /** All types including inactive ones (a handful, not paged). */
  list(filter?: { status?: RecordStatus }): Promise<LeaveType[]>;
  get(id: LeaveTypeId): Promise<LeaveType>;
  create(input: CreateLeaveTypeInput): Promise<LeaveType>;
  update(id: LeaveTypeId, input: UpdateLeaveTypeInput): Promise<LeaveType>;
  deactivate(id: LeaveTypeId, input: VersionInput): Promise<LeaveType>;
  activate(id: LeaveTypeId, input: VersionInput): Promise<LeaveType>;
}

export interface CreateLeavePolicyInput {
  leaveTypeId: LeaveTypeId;
  annualEntitlement: number;
  accrualMethod: AccrualMethod;
  carryForwardMax: number;
  maxConsecutiveDays: number | null;
  minNoticeDays: number;
  allowNegativeBalance: boolean;
  countHolidaysAndWeekends: boolean;
  effectiveFrom: IsoDate;
}

export interface UpdateLeavePolicyInput extends CreateLeavePolicyInput, VersionInput {}

/** Leave policy administration (`leave:policy:manage`). */
export interface LeavePolicyService {
  list(filter?: { leaveTypeId?: LeaveTypeId }): Promise<LeavePolicy[]>;
  get(id: LeavePolicyId): Promise<LeavePolicy>;
  create(input: CreateLeavePolicyInput): Promise<LeavePolicy>;
  update(id: LeavePolicyId, input: UpdateLeavePolicyInput): Promise<LeavePolicy>;
}
