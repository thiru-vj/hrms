'use client';

import {
  Combobox,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
  type ComboboxOption,
} from '@hrms/ui-web';
import type { HTMLInputTypeAttribute, ReactNode } from 'react';
import { useFormContext } from 'react-hook-form';

/**
 * Small field wrappers over ui-web's Form parts for the employee and profile forms. They read
 * the form from context (wrap the form in `<Form {...form}>`) and take dotted field names.
 */

export interface FormSectionProps {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

/** A titled group of fields (a fieldset, so screen readers announce the group). */
export function FormSection({ title, description, children, className }: FormSectionProps) {
  return (
    <fieldset className={cn('border-border space-y-4 rounded-lg border p-4 sm:p-5', className)}>
      <legend className="text-foreground px-1 text-base font-semibold">{title}</legend>
      {description ? <p className="text-muted-foreground -mt-2 text-sm">{description}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

interface BaseFieldProps {
  name: string;
  label: string;
  description?: string;
  /** Span both grid columns. */
  wide?: boolean;
  disabled?: boolean;
}

export interface TextFieldProps extends BaseFieldProps {
  type?: HTMLInputTypeAttribute;
  autoComplete?: string;
  placeholder?: string;
}

export function TextField({
  name,
  label,
  description,
  wide,
  disabled,
  type = 'text',
  autoComplete,
  placeholder,
}: TextFieldProps) {
  const { control } = useFormContext();
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={cn(wide && 'sm:col-span-2')}>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              type={type}
              autoComplete={autoComplete}
              placeholder={placeholder}
              disabled={disabled}
              {...field}
              value={(field.value as string | null | undefined) ?? ''}
            />
          </FormControl>
          {description ? <FormDescription>{description}</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

const NONE = '__none__';

export interface SelectFieldProps extends BaseFieldProps {
  options: readonly { value: string; label: string }[];
  placeholder?: string;
  /** Adds a "None" choice that stores `''`. */
  noneLabel?: string;
}

export function SelectField({
  name,
  label,
  description,
  wide,
  disabled,
  options,
  placeholder = 'Select…',
  noneLabel,
}: SelectFieldProps) {
  const { control } = useFormContext();
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const value = (field.value as string | null | undefined) ?? '';
        return (
          <FormItem className={cn(wide && 'sm:col-span-2')}>
            <FormLabel>{label}</FormLabel>
            <Select
              value={value === '' ? (noneLabel ? NONE : '') : value}
              disabled={disabled}
              onValueChange={(next) => {
                field.onChange(next === NONE ? '' : next);
              }}
            >
              <FormControl>
                <SelectTrigger className="w-full" onBlur={field.onBlur}>
                  <SelectValue placeholder={placeholder} />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {noneLabel ? <SelectItem value={NONE}>{noneLabel}</SelectItem> : null}
                {options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {description ? <FormDescription>{description}</FormDescription> : null}
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}

export interface ComboboxFieldProps extends BaseFieldProps {
  options: readonly ComboboxOption[];
  placeholder?: string;
  searchPlaceholder?: string;
}

/** Searchable single choice; picking the selected option again clears it (`''`). */
export function ComboboxField({
  name,
  label,
  description,
  wide,
  disabled,
  options,
  placeholder,
  searchPlaceholder,
}: ComboboxFieldProps) {
  const { control } = useFormContext();
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={cn(wide && 'sm:col-span-2')}>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Combobox
              options={options}
              value={
                ((field.value as string | null | undefined) ?? '') === ''
                  ? null
                  : (field.value as string)
              }
              onValueChange={(next) => {
                field.onChange(next ?? '');
              }}
              onBlur={field.onBlur}
              disabled={disabled}
              className="w-full"
              {...(placeholder ? { placeholder } : {})}
              {...(searchPlaceholder ? { searchPlaceholder } : {})}
            />
          </FormControl>
          {description ? <FormDescription>{description}</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** The six address fields under `address.*` (leave all blank for "no address"). */
export function AddressFields() {
  return (
    <>
      <TextField name="address.line1" label="Street address" autoComplete="address-line1" wide />
      <TextField name="address.line2" label="Address line 2" autoComplete="address-line2" wide />
      <TextField name="address.city" label="City" autoComplete="address-level2" />
      <TextField name="address.state" label="State / region" autoComplete="address-level1" />
      <TextField name="address.postalCode" label="Postal code" autoComplete="postal-code" />
      <TextField
        name="address.countryCode"
        label="Country code"
        placeholder="IN"
        autoComplete="country"
        description="Two letters, e.g. IN or US."
      />
    </>
  );
}

/** The emergency contact fields under `emergencyContact.*`. */
export function EmergencyContactFields() {
  return (
    <>
      <TextField name="emergencyContact.name" label="Contact name" />
      <TextField name="emergencyContact.relationship" label="Relationship" />
      <TextField name="emergencyContact.phone" label="Contact phone" type="tel" />
    </>
  );
}
