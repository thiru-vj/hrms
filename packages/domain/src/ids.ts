/**
 * Branded identifier types. IDs are opaque UUID strings on the wire (doc 05 §2);
 * the brand stops an `EmployeeId` from being passed where a `DepartmentId` is expected.
 */
declare const brand: unique symbol;

export type Brand<T, B extends string> = T & { readonly [brand]: B };

export type OrganizationId = Brand<string, 'OrganizationId'>;
export type UserId = Brand<string, 'UserId'>;
export type EmployeeId = Brand<string, 'EmployeeId'>;
export type DepartmentId = Brand<string, 'DepartmentId'>;
export type DesignationId = Brand<string, 'DesignationId'>;
export type AttendanceRecordId = Brand<string, 'AttendanceRecordId'>;
export type CorrectionRequestId = Brand<string, 'CorrectionRequestId'>;
export type LeaveTypeId = Brand<string, 'LeaveTypeId'>;
export type LeavePolicyId = Brand<string, 'LeavePolicyId'>;
export type LeaveRequestId = Brand<string, 'LeaveRequestId'>;
export type LeaveBalanceId = Brand<string, 'LeaveBalanceId'>;
export type LeaveTransactionId = Brand<string, 'LeaveTransactionId'>;
export type ApprovalStepId = Brand<string, 'ApprovalStepId'>;
export type HolidayId = Brand<string, 'HolidayId'>;
export type WorkScheduleId = Brand<string, 'WorkScheduleId'>;
export type ScheduleAssignmentId = Brand<string, 'ScheduleAssignmentId'>;
export type NotificationId = Brand<string, 'NotificationId'>;
export type AuditLogId = Brand<string, 'AuditLogId'>;
export type SessionId = Brand<string, 'SessionId'>;

/** Calendar date, `YYYY-MM-DD`, no zone (business dates: work date, leave dates, holidays). */
export type IsoDate = string;
/** Instant, ISO-8601 UTC (`2026-12-05T09:03:00.000Z`). */
export type IsoInstant = string;
/** Calendar month, `YYYY-MM`. */
export type IsoMonth = string;
/** Wall-clock time, `HH:mm` (24h). */
export type LocalTime = string;
/** IANA time-zone name, e.g. `Asia/Kolkata`. */
export type TimeZone = string;

export const asOrganizationId = (v: string): OrganizationId => v as OrganizationId;
export const asUserId = (v: string): UserId => v as UserId;
export const asEmployeeId = (v: string): EmployeeId => v as EmployeeId;
export const asDepartmentId = (v: string): DepartmentId => v as DepartmentId;
export const asDesignationId = (v: string): DesignationId => v as DesignationId;
export const asAttendanceRecordId = (v: string): AttendanceRecordId => v as AttendanceRecordId;
export const asCorrectionRequestId = (v: string): CorrectionRequestId => v as CorrectionRequestId;
export const asLeaveTypeId = (v: string): LeaveTypeId => v as LeaveTypeId;
export const asLeavePolicyId = (v: string): LeavePolicyId => v as LeavePolicyId;
export const asLeaveRequestId = (v: string): LeaveRequestId => v as LeaveRequestId;
export const asLeaveBalanceId = (v: string): LeaveBalanceId => v as LeaveBalanceId;
export const asLeaveTransactionId = (v: string): LeaveTransactionId => v as LeaveTransactionId;
export const asApprovalStepId = (v: string): ApprovalStepId => v as ApprovalStepId;
export const asHolidayId = (v: string): HolidayId => v as HolidayId;
export const asWorkScheduleId = (v: string): WorkScheduleId => v as WorkScheduleId;
export const asScheduleAssignmentId = (v: string): ScheduleAssignmentId =>
  v as ScheduleAssignmentId;
export const asNotificationId = (v: string): NotificationId => v as NotificationId;
export const asAuditLogId = (v: string): AuditLogId => v as AuditLogId;
export const asSessionId = (v: string): SessionId => v as SessionId;
