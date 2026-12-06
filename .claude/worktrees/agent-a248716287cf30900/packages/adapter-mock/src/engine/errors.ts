import { AppError, ERROR_CODE_KIND, toAppError } from '@hrms/data-access';
import type { ErrorCode } from '@hrms/data-access';

/**
 * Normalize anything a mock service throws into an `AppError`:
 * - `AppError` passes through
 * - `DomainError` (from `@hrms/domain` rules) keeps its code; the kind comes from
 *   `ERROR_CODE_KIND` (e.g. `LEAVE_OVERLAP` → conflict, `NOT_AN_APPROVER` → forbidden), and
 *   a `field` becomes a `fieldErrors` entry
 * - anything else is a bug in the mock: `AppError('server', 'UNKNOWN_ERROR')` with the
 *   original as `cause`
 */
export function toMockAppError(error: unknown, correlationId?: string): AppError {
  const appError = toAppError(error);
  if (correlationId === undefined || appError.correlationId !== undefined) return appError;
  return new AppError(appError.kind, appError.code, appError.message, {
    ...(appError.fieldErrors ? { fieldErrors: appError.fieldErrors } : {}),
    ...(appError.status !== undefined ? { status: appError.status } : {}),
    ...(appError.details ? { details: appError.details } : {}),
    correlationId,
    cause: appError.cause ?? error,
  });
}

/** Shorthands for the errors services throw most. */
export const mockErrors = {
  notFound: (details?: Record<string, unknown>): AppError =>
    new AppError('not_found', 'NOT_FOUND', undefined, details ? { details } : {}),
  forbidden: (details?: Record<string, unknown>): AppError =>
    new AppError('forbidden', 'FORBIDDEN', undefined, details ? { details } : {}),
  /** One invalid field → `validation` / `VALIDATION_ERROR` with a field error. */
  validation: (field: string, message: string, code = 'invalid'): AppError =>
    new AppError('validation', 'VALIDATION_ERROR', message, {
      fieldErrors: [{ field, code, message }],
    }),
  /** Any known code with its default kind (e.g. `of('LEAVE_OVERLAP')`). */
  of: (code: ErrorCode, message?: string, details?: Record<string, unknown>): AppError =>
    new AppError(ERROR_CODE_KIND[code], code, message, details ? { details } : {}),
  /** Demo-only limitation (e.g. password login). */
  notSupported: (message: string): AppError =>
    new AppError('server', 'NOT_SUPPORTED_IN_MODE', message),
};
