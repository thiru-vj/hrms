'use client';

import { toAppError, type AppError, type FieldError } from '@hrms/data-access';
import { useCallback } from 'react';
import type { FieldPath, FieldValues, UseFormReturn, UseFormSetError } from 'react-hook-form';
import { showAppErrorToast } from '../hooks/useAppErrorToast';

/** RHF key for server messages that don't belong to a field. Read it with `formState.errors.root?.server`. */
export const SERVER_ERROR_KEY = 'root.server' as const;

export interface ApplyFieldErrorsOptions<T extends FieldValues> {
  /**
   * Form fields that may receive server errors. Errors for other fields (or with no field)
   * go to {@link SERVER_ERROR_KEY}. Omit to apply every field error as-is.
   */
  fields?: readonly FieldPath<T>[];
  /** Server field name → form field, when they differ (e.g. `{ 'contact.email': 'email' }`). */
  fieldMap?: Readonly<Record<string, FieldPath<T>>>;
  /** Focus the first field that received an error. Default true. */
  shouldFocus?: boolean;
}

export interface ApplyFieldErrorsResult {
  appError: AppError;
  /** Number of form fields that received an error. */
  applied: number;
  /** Field errors that could not be mapped to a form field. */
  unmatched: FieldError[];
}

/**
 * Map `AppError.fieldErrors` (doc 05 `errors[]`, dotted paths) onto React Hook Form fields
 * with `setError`. Unmatched messages are joined into {@link SERVER_ERROR_KEY}.
 */
export function applyFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  options: ApplyFieldErrorsOptions<T> = {},
): ApplyFieldErrorsResult {
  const { fields, fieldMap, shouldFocus = true } = options;
  const appError = toAppError(error);
  const unmatched: FieldError[] = [];
  const seen = new Set<string>();
  let applied = 0;

  for (const fieldError of appError.fieldErrors ?? []) {
    const target = (fieldMap?.[fieldError.field] ?? fieldError.field) as FieldPath<T>;
    const known = target !== '' && (!fields || fields.includes(target));
    if (!known) {
      unmatched.push(fieldError);
      continue;
    }
    // One message per field: the first one wins (the server orders by relevance).
    if (seen.has(target)) continue;
    seen.add(target);
    setError(
      target,
      { type: 'server', message: fieldError.message },
      { shouldFocus: shouldFocus && applied === 0 },
    );
    applied += 1;
  }

  if (unmatched.length > 0) {
    setError(SERVER_ERROR_KEY, {
      type: 'server',
      message: unmatched.map((e) => e.message).join(' '),
    });
  }

  return { appError, applied, unmatched };
}

/**
 * Returns `handleServerError(error)` for a form's mutation `onError`: field errors go onto
 * the fields (see {@link applyFieldErrors}); anything else becomes an error toast.
 *
 * @example
 * const handleServerError = useServerFormErrors(form);
 * mutation.mutate(values, { onError: handleServerError });
 */
export function useServerFormErrors<T extends FieldValues, C = unknown, TT = T>(
  form: Pick<UseFormReturn<T, C, TT>, 'setError'>,
  options: ApplyFieldErrorsOptions<T> = {},
): (error: unknown) => AppError {
  const { setError } = form;
  const { fields, fieldMap, shouldFocus } = options;

  return useCallback(
    (error: unknown) => {
      const result = applyFieldErrors(error, setError, {
        ...(fields ? { fields } : {}),
        ...(fieldMap ? { fieldMap } : {}),
        ...(shouldFocus === undefined ? {} : { shouldFocus }),
      });
      if (result.applied === 0) showAppErrorToast(result.appError);
      return result.appError;
    },
    [setError, fields, fieldMap, shouldFocus],
  );
}
