/** Category of failure; the UI decides how to react based on `kind` (doc 11 §4). */
export const AppErrorKind = {
  VALIDATION: 'validation',
  UNAUTHENTICATED: 'unauthenticated',
  FORBIDDEN: 'forbidden',
  NOT_FOUND: 'not_found',
  CONFLICT: 'conflict',
  RATE_LIMITED: 'rate_limited',
  NETWORK: 'network',
  SERVER: 'server',
} as const;
export type AppErrorKind = (typeof AppErrorKind)[keyof typeof AppErrorKind];
export const APP_ERROR_KINDS: readonly AppErrorKind[] = Object.values(AppErrorKind);

/**
 * Stable machine codes. The UI switches on `code`, never on message text (doc 05 §2).
 * Every code has a default kind (HTTP-status family) in {@link ERROR_CODE_KIND}.
 */
export const ERROR_CODES = {
  // doc 05 §2
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  VERSION_CONFLICT: 'VERSION_CONFLICT',
  DUPLICATE_CHECK_IN: 'DUPLICATE_CHECK_IN',
  NOT_CHECKED_IN: 'NOT_CHECKED_IN',
  LEAVE_OVERLAP: 'LEAVE_OVERLAP',
  INSUFFICIENT_LEAVE_BALANCE: 'INSUFFICIENT_LEAVE_BALANCE',
  INVALID_STATE_TRANSITION: 'INVALID_STATE_TRANSITION',
  RATE_LIMITED: 'RATE_LIMITED',
  ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
  // Domain rule codes (DomainErrorCode)
  ALREADY_CHECKED_OUT: 'ALREADY_CHECKED_OUT',
  SELF_APPROVAL_NOT_ALLOWED: 'SELF_APPROVAL_NOT_ALLOWED',
  NOT_AN_APPROVER: 'NOT_AN_APPROVER',
  INVALID_DATE_RANGE: 'INVALID_DATE_RANGE',
  INVALID_LEAVE_SESSION: 'INVALID_LEAVE_SESSION',
  HALF_DAY_NOT_ALLOWED: 'HALF_DAY_NOT_ALLOWED',
  BALANCE_INCONSISTENT: 'BALANCE_INCONSISTENT',
  MANAGER_CYCLE: 'MANAGER_CYCLE',
  EMAIL_ALREADY_EXISTS: 'EMAIL_ALREADY_EXISTS',
  DEPARTMENT_HAS_ACTIVE_MEMBERS: 'DEPARTMENT_HAS_ACTIVE_MEMBERS',
  EMPLOYEE_INACTIVE: 'EMPLOYEE_INACTIVE',
  // Auth
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  SESSION_EXPIRED: 'SESSION_EXPIRED',
  INVALID_RESET_TOKEN: 'INVALID_RESET_TOKEN',
  // Client / transport
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT: 'TIMEOUT',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  SERVER_ERROR: 'SERVER_ERROR',
  UNKNOWN_ERROR: 'UNKNOWN_ERROR',
  // Modes
  NOT_IMPLEMENTED_IN_DEMO: 'NOT_IMPLEMENTED_IN_DEMO',
  NOT_SUPPORTED_IN_MODE: 'NOT_SUPPORTED_IN_MODE',
  LIVE_NOT_CONFIGURED: 'LIVE_NOT_CONFIGURED',
  MODE_NOT_AVAILABLE: 'MODE_NOT_AVAILABLE',
} as const;
export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/** Default kind per code. Adapters may override (e.g. a backend returning 404 for FORBIDDEN). */
export const ERROR_CODE_KIND: Readonly<Record<ErrorCode, AppErrorKind>> = {
  VALIDATION_ERROR: 'validation',
  UNAUTHENTICATED: 'unauthenticated',
  FORBIDDEN: 'forbidden',
  NOT_FOUND: 'not_found',
  VERSION_CONFLICT: 'conflict',
  DUPLICATE_CHECK_IN: 'conflict',
  NOT_CHECKED_IN: 'conflict',
  LEAVE_OVERLAP: 'conflict',
  INSUFFICIENT_LEAVE_BALANCE: 'validation',
  INVALID_STATE_TRANSITION: 'conflict',
  RATE_LIMITED: 'rate_limited',
  ACCOUNT_LOCKED: 'unauthenticated',
  ALREADY_CHECKED_OUT: 'conflict',
  SELF_APPROVAL_NOT_ALLOWED: 'forbidden',
  NOT_AN_APPROVER: 'forbidden',
  INVALID_DATE_RANGE: 'validation',
  INVALID_LEAVE_SESSION: 'validation',
  HALF_DAY_NOT_ALLOWED: 'validation',
  BALANCE_INCONSISTENT: 'conflict',
  MANAGER_CYCLE: 'validation',
  EMAIL_ALREADY_EXISTS: 'conflict',
  DEPARTMENT_HAS_ACTIVE_MEMBERS: 'conflict',
  EMPLOYEE_INACTIVE: 'validation',
  INVALID_CREDENTIALS: 'unauthenticated',
  SESSION_EXPIRED: 'unauthenticated',
  INVALID_RESET_TOKEN: 'validation',
  NETWORK_ERROR: 'network',
  TIMEOUT: 'network',
  SERVICE_UNAVAILABLE: 'server',
  SERVER_ERROR: 'server',
  UNKNOWN_ERROR: 'server',
  NOT_IMPLEMENTED_IN_DEMO: 'server',
  NOT_SUPPORTED_IN_MODE: 'server',
  LIVE_NOT_CONFIGURED: 'server',
  MODE_NOT_AVAILABLE: 'server',
};

/** Fallback user-facing messages (English). UIs usually map `code` to their own copy. */
export const DEFAULT_ERROR_MESSAGES: Readonly<Record<ErrorCode, string>> = {
  VALIDATION_ERROR: 'One or more fields are invalid.',
  UNAUTHENTICATED: 'Please sign in to continue.',
  FORBIDDEN: 'You do not have permission to do this.',
  NOT_FOUND: 'We could not find what you were looking for.',
  VERSION_CONFLICT: 'This record was changed by someone else. Reload and try again.',
  DUPLICATE_CHECK_IN: 'You have already checked in today.',
  NOT_CHECKED_IN: 'You have not checked in today.',
  LEAVE_OVERLAP: 'These dates overlap another pending or approved leave.',
  INSUFFICIENT_LEAVE_BALANCE: 'You do not have enough leave balance.',
  INVALID_STATE_TRANSITION: 'This action is no longer possible for this item.',
  RATE_LIMITED: 'Too many attempts. Please wait and try again.',
  ACCOUNT_LOCKED: 'This account is temporarily locked.',
  ALREADY_CHECKED_OUT: 'You have already checked out today.',
  SELF_APPROVAL_NOT_ALLOWED: 'You cannot approve or reject your own request.',
  NOT_AN_APPROVER: 'You are not an approver for this request.',
  INVALID_DATE_RANGE: 'End date must be on or after start date.',
  INVALID_LEAVE_SESSION: 'This combination of half-day sessions is not valid.',
  HALF_DAY_NOT_ALLOWED: 'This leave type cannot be taken as a half day.',
  BALANCE_INCONSISTENT: 'The leave balance is inconsistent. Please contact HR.',
  MANAGER_CYCLE: 'This manager reports (directly or indirectly) to the employee.',
  EMAIL_ALREADY_EXISTS: 'This email address is already in use.',
  DEPARTMENT_HAS_ACTIVE_MEMBERS: 'This department still has active members.',
  EMPLOYEE_INACTIVE: 'The selected employee is not active.',
  INVALID_CREDENTIALS: 'Workspace, email or password is incorrect.',
  SESSION_EXPIRED: 'Your session has expired. Please sign in again.',
  INVALID_RESET_TOKEN: 'This reset link is invalid or has expired.',
  NETWORK_ERROR: 'Cannot reach the server. Check your connection.',
  TIMEOUT: 'The server took too long to respond.',
  SERVICE_UNAVAILABLE: 'The service is temporarily unavailable.',
  SERVER_ERROR: 'Something went wrong on our side.',
  UNKNOWN_ERROR: 'Something went wrong.',
  NOT_IMPLEMENTED_IN_DEMO: 'This feature is not available in demo mode yet.',
  NOT_SUPPORTED_IN_MODE: 'This action is not available in the current mode.',
  LIVE_NOT_CONFIGURED: 'Live backend not configured.',
  MODE_NOT_AVAILABLE: 'This data mode is not available in this deployment.',
};

export function isErrorCode(value: string): value is ErrorCode {
  return Object.hasOwn(ERROR_CODE_KIND, value);
}
