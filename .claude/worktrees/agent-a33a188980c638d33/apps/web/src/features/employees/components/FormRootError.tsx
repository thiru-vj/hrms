'use client';

import { CircleAlert } from 'lucide-react';
import { useFormState } from 'react-hook-form';

/** Server messages that belong to no field (`root.server`), shown above the form buttons. */
export function FormRootError() {
  const { errors } = useFormState();
  const message = errors.root?.server?.message;
  if (!message) return null;
  return (
    <p
      role="alert"
      className="border-destructive bg-destructive-soft text-destructive-strong flex items-start gap-2 rounded-md border p-3 text-sm"
    >
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {message}
    </p>
  );
}
