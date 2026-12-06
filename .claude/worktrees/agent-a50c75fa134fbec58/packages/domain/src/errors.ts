/**
 * Business-rule violations raised by pure domain rules.
 * Codes are the stable machine codes of doc 05 §2 (plus rule-specific ones);
 * `@hrms/data-access` maps each code to an `AppError` kind.
 */
export const DomainErrorCode = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  VERSION_CONFLICT: 'VERSION_CONFLICT',
  DUPLICATE_CHECK_IN: 'DUPLICATE_CHECK_IN',
  NOT_CHECKED_IN: 'NOT_CHECKED_IN',
  ALREADY_CHECKED_OUT: 'ALREADY_CHECKED_OUT',
  LEAVE_OVERLAP: 'LEAVE_OVERLAP',
  INSUFFICIENT_LEAVE_BALANCE: 'INSUFFICIENT_LEAVE_BALANCE',
  INVALID_STATE_TRANSITION: 'INVALID_STATE_TRANSITION',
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
} as const;
export type DomainErrorCode = (typeof DomainErrorCode)[keyof typeof DomainErrorCode];
export const DOMAIN_ERROR_CODES: readonly DomainErrorCode[] = Object.values(DomainErrorCode);

export interface DomainErrorOptions {
  /** Form field the error belongs to, when it maps to one input. */
  field?: string;
  /** Structured, non-sensitive context (e.g. `{ available: 1.5, requested: 3 }`). */
  details?: Readonly<Record<string, unknown>>;
  cause?: unknown;
}

export class DomainError extends Error {
  override readonly name = 'DomainError';
  readonly code: DomainErrorCode;
  readonly field: string | undefined;
  readonly details: Readonly<Record<string, unknown>> | undefined;

  constructor(code: DomainErrorCode, message: string, options: DomainErrorOptions = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.code = code;
    this.field = options.field;
    this.details = options.details;
  }
}

/** Works across package copies (duck-typed on `name` + `code`). */
export function isDomainError(error: unknown): error is DomainError {
  return (
    error instanceof DomainError ||
    (error instanceof Error &&
      error.name === 'DomainError' &&
      typeof (error as { code?: unknown }).code === 'string')
  );
}
