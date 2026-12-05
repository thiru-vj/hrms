/** Fine-grained permissions, exactly as in doc 07 §1. */
export const Permission = {
  EMPLOYEE_READ_SELF: 'employee:read:self',
  EMPLOYEE_UPDATE_SELF: 'employee:update:self',
  EMPLOYEE_READ_TEAM: 'employee:read:team',
  EMPLOYEE_READ_ANY: 'employee:read:any',
  EMPLOYEE_CREATE: 'employee:create',
  EMPLOYEE_UPDATE: 'employee:update',
  EMPLOYEE_DEACTIVATE: 'employee:deactivate',
  EMPLOYEE_ASSIGN_MANAGER: 'employee:assign-manager',
  USER_ASSIGN_ROLES: 'user:assign-roles',
  DEPARTMENT_MANAGE: 'department:manage',
  DESIGNATION_MANAGE: 'designation:manage',
  DEPARTMENT_READ: 'department:read',
  DESIGNATION_READ: 'designation:read',
  ATTENDANCE_SELF: 'attendance:self',
  ATTENDANCE_READ_TEAM: 'attendance:read:team',
  ATTENDANCE_CORRECTION_REVIEW: 'attendance:correction:review',
  ATTENDANCE_READ_ANY: 'attendance:read:any',
  LEAVE_APPLY: 'leave:apply',
  LEAVE_READ_SELF: 'leave:read:self',
  LEAVE_CANCEL_SELF: 'leave:cancel:self',
  LEAVE_APPROVE: 'leave:approve',
  LEAVE_READ_TEAM: 'leave:read:team',
  LEAVE_POLICY_MANAGE: 'leave:policy:manage',
  LEAVE_BALANCE_ADJUST: 'leave:balance:adjust',
  LEAVE_READ_ANY: 'leave:read:any',
  HOLIDAY_MANAGE: 'holiday:manage',
  SETTINGS_MANAGE: 'settings:manage',
  SCHEDULE_MANAGE: 'schedule:manage',
  REPORT_READ_TEAM: 'report:read:team',
  REPORT_READ_ANY: 'report:read:any',
  AUDIT_READ: 'audit:read',
} as const;
export type Permission = (typeof Permission)[keyof typeof Permission];

/** Every permission, in matrix order (stable for sorting and display). */
export const PERMISSIONS: readonly Permission[] = Object.values(Permission);

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}
