import { AppError } from '@hrms/data-access';
import type * as UiWeb from '@hrms/ui-web';
import { act, renderHook } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { SERVER_ERROR_KEY, applyFieldErrors, useServerFormErrors } from './applyFieldErrors';

const toastError = vi.hoisted(() => vi.fn());

vi.mock('@hrms/ui-web', async (importOriginal) => ({
  ...(await importOriginal<typeof UiWeb>()),
  toast: { error: toastError },
}));

interface Values {
  email: string;
  address: { city: string };
}

const validationError = AppError.of('VALIDATION_ERROR', undefined, {
  fieldErrors: [
    { field: 'email', code: 'taken', message: 'This email address is already in use.' },
    { field: 'email', code: 'format', message: 'Second message is ignored.' },
    { field: 'address.city', code: 'required', message: 'Enter a city.' },
    { field: 'tenantId', code: 'invalid', message: 'Workspace is invalid.' },
  ],
});

describe('applyFieldErrors', () => {
  it('maps field errors onto the form and collects the rest under root.server', () => {
    const setError = vi.fn();
    const result = applyFieldErrors<Values>(validationError, setError, {
      fields: ['email', 'address.city'],
    });

    expect(result.applied).toBe(2);
    expect(result.unmatched.map((e) => e.field)).toEqual(['tenantId']);
    expect(setError).toHaveBeenCalledWith(
      'email',
      { type: 'server', message: 'This email address is already in use.' },
      { shouldFocus: true },
    );
    expect(setError).toHaveBeenCalledWith(
      'address.city',
      { type: 'server', message: 'Enter a city.' },
      { shouldFocus: false },
    );
    expect(setError).toHaveBeenCalledWith(SERVER_ERROR_KEY, {
      type: 'server',
      message: 'Workspace is invalid.',
    });
    expect(setError).toHaveBeenCalledTimes(3);
  });

  it('renames server fields with fieldMap and accepts Zod-style issues', () => {
    const setError = vi.fn();
    applyFieldErrors<Values>(
      { issues: [{ path: ['contactEmail'], message: 'Invalid email', code: 'invalid_format' }] },
      setError,
      { fieldMap: { contactEmail: 'email' } },
    );
    expect(setError).toHaveBeenCalledWith(
      'email',
      { type: 'server', message: 'Invalid email' },
      { shouldFocus: true },
    );
  });
});

describe('useServerFormErrors', () => {
  it('sets field errors on a real form, or toasts when there are none', () => {
    toastError.mockClear();
    const { result } = renderHook(() => {
      const form = useForm<Values>({ defaultValues: { email: '', address: { city: '' } } });
      return { form, handle: useServerFormErrors(form) };
    });

    act(() => {
      result.current.handle(validationError);
    });
    expect(result.current.form.getFieldState('email').error?.message).toBe(
      'This email address is already in use.',
    );
    expect(toastError).not.toHaveBeenCalled();

    act(() => {
      result.current.handle(
        AppError.of('VERSION_CONFLICT', undefined, { correlationId: 'corr-1' }),
      );
    });
    expect(toastError).toHaveBeenCalledWith('This changed while you were working', {
      description:
        'This record was changed by someone else. Reload and try again. Reference: corr-1',
    });
  });
});
