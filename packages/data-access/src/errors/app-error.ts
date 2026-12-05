import { isDomainError } from '@hrms/domain';
import { DEFAULT_ERROR_MESSAGES, ERROR_CODE_KIND, ERROR_CODES, isErrorCode } from './error-codes';
import type { AppErrorKind, ErrorCode } from './error-codes';

/** One field-level problem (doc 05 `errors[]`). `field` is a dotted path (`address.city`). */
export interface FieldError {
  field: string;
  code: string;
  message: string;
}

export interface AppErrorOptions {
  fieldErrors?: readonly FieldError[];
  /** Server correlation id, shown by `ErrorState` (doc 08). */
  correlationId?: string;
  /** HTTP status when the error came from a response. */
  status?: number;
  /** Structured, non-sensitive context (e.g. `{ conflictingRequestId }`). */
  details?: Readonly<Record<string, unknown>>;
  cause?: unknown;
}

/**
 * The only error type adapters may throw (doc 11 §4).
 * `code` is an {@link ErrorCode} for known errors; a backend may send codes this client
 * does not know yet, so the type stays open (`ErrorCode | (string & {})`).
 */
export class AppError extends Error {
  override readonly name = 'AppError';
  readonly kind: AppErrorKind;
  readonly code: ErrorCode | (string & {});
  readonly fieldErrors: readonly FieldError[] | undefined;
  readonly correlationId: string | undefined;
  readonly status: number | undefined;
  readonly details: Readonly<Record<string, unknown>> | undefined;

  constructor(
    kind: AppErrorKind,
    code: ErrorCode | (string & {}),
    message?: string,
    options: AppErrorOptions = {},
  ) {
    super(
      message ??
        (isErrorCode(code) ? DEFAULT_ERROR_MESSAGES[code] : DEFAULT_ERROR_MESSAGES.UNKNOWN_ERROR),
      options.cause === undefined ? undefined : { cause: options.cause },
    );
    this.kind = kind;
    this.code = code;
    this.fieldErrors = options.fieldErrors;
    this.correlationId = options.correlationId;
    this.status = options.status;
    this.details = options.details;
  }

  /** Build an error whose kind is the code's default kind. */
  static of(code: ErrorCode, message?: string, options?: AppErrorOptions): AppError {
    return new AppError(ERROR_CODE_KIND[code], code, message, options);
  }

  /** Plain, serializable shape (logging, postMessage, tests). */
  toJSON(): {
    name: 'AppError';
    kind: AppErrorKind;
    code: string;
    message: string;
    fieldErrors?: readonly FieldError[];
    correlationId?: string;
  } {
    return {
      name: this.name,
      kind: this.kind,
      code: this.code,
      message: this.message,
      ...(this.fieldErrors ? { fieldErrors: this.fieldErrors } : {}),
      ...(this.correlationId ? { correlationId: this.correlationId } : {}),
    };
  }
}

const KINDS = new Set<string>(Object.values(ERROR_CODE_KIND));

/** `instanceof`, or duck-typed for copies from another bundle / realm. */
export function isAppError(error: unknown): error is AppError {
  if (error instanceof AppError) return true;
  if (!(error instanceof Error) || error.name !== 'AppError') return false;
  const { kind, code } = error as { kind?: unknown; code?: unknown };
  return typeof kind === 'string' && KINDS.has(kind) && typeof code === 'string';
}

/** `true` when `error` is an AppError with this code. */
export function hasErrorCode(error: unknown, code: ErrorCode): error is AppError {
  return isAppError(error) && error.code === code;
}

interface IssueLike {
  path: readonly PropertyKey[];
  message: string;
  code?: string;
}

function isIssueList(value: unknown): value is { issues: readonly IssueLike[] } {
  const issues = (value as { issues?: unknown } | null)?.issues;
  return (
    Array.isArray(issues) &&
    issues.every(
      (i: unknown) =>
        typeof (i as IssueLike | null)?.message === 'string' &&
        Array.isArray((i as IssueLike).path),
    )
  );
}

/**
 * Normalize anything thrown into an {@link AppError}:
 * - an AppError is returned as-is
 * - a `DomainError` keeps its code; the kind comes from {@link ERROR_CODE_KIND}
 * - a schema error with `issues[]` (Zod) becomes `validation` with `fieldErrors`
 * - `AbortError` / `TimeoutError` → `network` / `TIMEOUT`; a fetch `TypeError` → `NETWORK_ERROR`
 * - anything else → `server` / `UNKNOWN_ERROR`
 */
export function toAppError(error: unknown): AppError {
  if (isAppError(error)) return error;

  if (isDomainError(error)) {
    return new AppError(ERROR_CODE_KIND[error.code], error.code, error.message, {
      ...(error.field
        ? { fieldErrors: [{ field: error.field, code: error.code, message: error.message }] }
        : {}),
      ...(error.details ? { details: error.details } : {}),
      cause: error,
    });
  }

  if (isIssueList(error)) {
    return new AppError('validation', ERROR_CODES.VALIDATION_ERROR, undefined, {
      fieldErrors: error.issues.map((issue) => ({
        field: issue.path.map(String).join('.'),
        code: issue.code ?? 'invalid',
        message: issue.message,
      })),
      cause: error,
    });
  }

  if (error instanceof Error) {
    if (error.name === 'AbortError' || error.name === 'TimeoutError') {
      return new AppError('network', ERROR_CODES.TIMEOUT, undefined, { cause: error });
    }
    if (error.name === 'TypeError' && /fetch|network/i.test(error.message)) {
      return new AppError('network', ERROR_CODES.NETWORK_ERROR, undefined, { cause: error });
    }
    return new AppError('server', ERROR_CODES.UNKNOWN_ERROR, undefined, { cause: error });
  }

  return new AppError('server', ERROR_CODES.UNKNOWN_ERROR, undefined, { cause: error });
}
