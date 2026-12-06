'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useUpdateProfile } from '@hrms/app-core';
import { toAppError, type UpdateProfileInput } from '@hrms/data-access';
import type { Employee } from '@hrms/domain';
import { Button, Form, Spinner, toast } from '@hrms/ui-web';
import { profileUpdateSchema } from '@hrms/validation';
import { Lock } from 'lucide-react';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import {
  AddressFields,
  EmergencyContactFields,
  FormRootError,
  FormSection,
  TextField,
  addressToForm,
  emergencyContactToForm,
  normalizeOptionalGroups,
  type AddressFormValues,
  type EmergencyContactFormValues,
} from '@/features/employees';
import { useServerFormErrors } from '@/shared/forms';

export interface ProfileFormValues {
  phone: string;
  personalEmail: string;
  address: AddressFormValues;
  emergencyContact: EmergencyContactFormValues;
  version: number;
}

export function profileToForm(employee: Employee): ProfileFormValues {
  return {
    phone: employee.phone ?? '',
    personalEmail: employee.personalEmail ?? '',
    address: addressToForm(employee.address),
    emergencyContact: emergencyContactToForm(employee.emergencyContact),
    version: employee.version,
  };
}

const resolver = zodResolver(
  z.preprocess(
    (v) => normalizeOptionalGroups(v),
    profileUpdateSchema,
  ) as unknown as typeof profileUpdateSchema,
) as unknown as Resolver<ProfileFormValues, unknown, UpdateProfileInput>;

const SERVER_FIELDS = [
  'phone',
  'personalEmail',
  'address.line1',
  'address.city',
  'address.countryCode',
  'emergencyContact.name',
  'emergencyContact.relationship',
  'emergencyContact.phone',
] as const;

export interface ProfileEditFormProps {
  profile: Employee;
  onSaved?: () => void;
}

/**
 * The allow-listed self-service fields only (phone, personal email, address, emergency
 * contact). Name, work email, job and manager are read-only here; HR changes them.
 */
export function ProfileEditForm({ profile, onSaved }: ProfileEditFormProps) {
  const update = useUpdateProfile();
  const form = useForm<ProfileFormValues, unknown, UpdateProfileInput>({
    resolver,
    defaultValues: profileToForm(profile),
  });
  const handleServerError = useServerFormErrors(form, { fields: SERVER_FIELDS });

  async function onSubmit(input: UpdateProfileInput) {
    try {
      const saved = await update.mutateAsync(input);
      form.reset(profileToForm(saved));
      toast.success('Profile saved');
      onSaved?.();
    } catch (error) {
      if (toAppError(error).code === 'VERSION_CONFLICT') {
        form.setError('root.server', {
          message: 'Your profile changed in another tab. Reload the page and try again.',
        });
        return;
      }
      handleServerError(error);
    }
  }

  return (
    <Form {...form}>
      <form
        noValidate
        aria-label="Edit profile"
        className="max-w-3xl space-y-6"
        onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
      >
        <p className="text-muted-foreground flex items-start gap-2 text-sm">
          <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
          Your name, work email, job details and manager are managed by HR. Ask an administrator to
          change them.
        </p>
        <FormSection title="Contact">
          <TextField name="phone" label="Phone" type="tel" autoComplete="tel" />
          <TextField
            name="personalEmail"
            label="Personal email"
            type="email"
            autoComplete="email"
          />
        </FormSection>
        <FormSection title="Address" description="Optional: leave every field blank for none.">
          <AddressFields />
        </FormSection>
        <FormSection title="Emergency contact" description="Optional.">
          <EmergencyContactFields />
        </FormSection>
        <FormRootError />
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!form.formState.isDirty || update.isPending}
            onClick={() => {
              form.reset(profileToForm(profile));
            }}
          >
            Discard changes
          </Button>
          <Button
            type="submit"
            disabled={update.isPending}
            aria-busy={update.isPending || undefined}
          >
            {update.isPending ? <Spinner size="sm" label="Saving" /> : null}
            Save profile
          </Button>
        </div>
      </form>
    </Form>
  );
}
