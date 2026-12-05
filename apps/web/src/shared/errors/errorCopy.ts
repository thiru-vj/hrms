import { isErrorCode, toAppError, type AppError, type AppErrorKind } from '@hrms/data-access';

export interface ErrorCopy {
  title: string;
  description: string;
}

/** Friendly copy per error kind (doc 11 §4: the UI reacts to `kind`, never to message text). */
export const ERROR_KIND_COPY: Readonly<Record<AppErrorKind, ErrorCopy>> = {
  validation: {
    title: 'Some details need attention',
    description: 'Check the highlighted fields and try again.',
  },
  unauthenticated: {
    title: 'Your session has ended',
    description: 'Sign in again to continue.',
  },
  forbidden: {
    title: 'You don’t have access to this',
    description: 'Ask an administrator if you think you should.',
  },
  not_found: {
    title: 'We couldn’t find that',
    description: 'It may have been moved or deleted.',
  },
  conflict: {
    title: 'This changed while you were working',
    description: 'Reload to see the latest version, then try again.',
  },
  rate_limited: {
    title: 'Too many requests',
    description: 'Wait a moment, then try again.',
  },
  network: {
    title: 'Can’t reach the server',
    description: 'Check your connection, then try again.',
  },
  server: {
    title: 'Something went wrong',
    description:
      'Please try again. If it keeps happening, contact support with the reference below.',
  },
};

/** Codes whose own message adds nothing to the kind's copy. */
const GENERIC_CODES = new Set<string>([
  'UNKNOWN_ERROR',
  'SERVER_ERROR',
  'VALIDATION_ERROR',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'RATE_LIMITED',
  'NETWORK_ERROR',
]);

/**
 * Title + description for any error. The title comes from `kind`; the description is the
 * error's own message when the code is specific and known (e.g. `LEAVE_OVERLAP`), otherwise
 * the kind's generic copy. Unknown codes from a `server` error never leak raw text.
 */
export function getErrorCopy(error: unknown): ErrorCopy & { appError: AppError } {
  const appError = toAppError(error);
  const base = ERROR_KIND_COPY[appError.kind];
  const specific =
    isErrorCode(appError.code) && !GENERIC_CODES.has(appError.code) && appError.message !== '';
  return {
    appError,
    title: base.title,
    description: specific ? appError.message : base.description,
  };
}
