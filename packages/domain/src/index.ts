/**
 * Public surface of @hrms/domain: frontend-owned models, enums, branded IDs,
 * the permission matrix and pure business rules. No I/O, no framework.
 *
 * Rules are exported flat (`countLeaveDays`, `reserve`, `approveStep`, …) and as namespaces
 * (`leaveRules.reject`, `attendanceRules.evaluateDay`, `employeeRules.initials`) for call
 * sites where a bare name such as `reject` would be ambiguous.
 */
export * from './enums';
export { DOMAIN_ERROR_CODES, DomainError, DomainErrorCode, isDomainError } from './errors';
export type { DomainErrorOptions } from './errors';
export * from './ids';
export * from './models';
export * from './permissions';
export * from './rules/attendance';
export * from './rules/employees';
export * from './rules/leave';
export * as attendanceRules from './rules/attendance';
export * as employeeRules from './rules/employees';
export * as leaveRules from './rules/leave';
export * from './rules/org';
export * as orgRules from './rules/org';
