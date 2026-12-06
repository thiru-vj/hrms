'use client';

import type { AppError } from '@hrms/data-access';
import { toast } from '@hrms/ui-web';
import { useCallback } from 'react';
import { getErrorCopy } from '../errors/errorCopy';

export interface AppErrorToastOptions {
  /** Replace the kind-based title, e.g. "Could not approve the request". */
  title?: string;
  /** Replace the description. */
  description?: string;
}

/** Show `toast.error` for any error: friendly copy per kind + the correlation id. */
export function showAppErrorToast(error: unknown, options: AppErrorToastOptions = {}): AppError {
  const copy = getErrorCopy(error);
  const { correlationId } = copy.appError;
  const description = options.description ?? copy.description;
  toast.error(options.title ?? copy.title, {
    description: correlationId ? `${description} Reference: ${correlationId}` : description,
  });
  return copy.appError;
}

/**
 * Returns a stable `(error, options?) => AppError` that shows an error toast. Use it in
 * mutation `onError` handlers for errors that don't belong to a form field.
 *
 * @example
 * const showError = useAppErrorToast();
 * approve.mutate(id, { onError: (error) => showError(error, { title: 'Could not approve' }) });
 */
export function useAppErrorToast(): (error: unknown, options?: AppErrorToastOptions) => AppError {
  return useCallback(
    (error: unknown, options?: AppErrorToastOptions) => showAppErrorToast(error, options),
    [],
  );
}
