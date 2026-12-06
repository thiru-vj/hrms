import { toAppError } from '@hrms/data-access';
import type { FieldPath, FieldValues, UseFormReturn } from 'react-hook-form';

/**
 * Show a failed submit on the form: field errors from the server on their fields (when the
 * field is on this form), everything else as the form's root error.
 */
export function applyServerErrors<TValues extends FieldValues, TOutput>(
  form: UseFormReturn<TValues, unknown, TOutput>,
  error: unknown,
  fields: readonly FieldPath<TValues>[],
): void {
  const appError = toAppError(error);
  let placed = false;
  for (const fieldError of appError.fieldErrors ?? []) {
    const field = fields.find((name) => name === fieldError.field);
    if (field) {
      form.setError(field, { message: fieldError.message });
      placed = true;
    }
  }
  if (!placed) form.setError('root', { message: appError.message });
}
