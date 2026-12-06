'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Calendar,
  Checkbox,
  Combobox,
  DatePicker,
  DateRangePicker,
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Label,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
  toast,
  useFormField,
} from '@hrms/ui-web';
import type { ComboboxOption, DateRange } from '@hrms/ui-web';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { GallerySection, Specimen } from './GalleryLayout';

const EMPLOYMENT_TYPES = ['full-time', 'part-time', 'contractor'] as const;

const schema = z.object({
  fullName: z.string().trim().min(2, 'Enter at least 2 characters.'),
  email: z.email('Enter a valid email address.'),
  department: z.string().min(1, 'Pick a department.'),
  managerId: z.string().min(1, 'Pick a manager.'),
  employmentType: z
    .string()
    .refine(
      (value) => (EMPLOYMENT_TYPES as readonly string[]).includes(value),
      'Pick an employment type.',
    ),
  startDate: z.date({ error: 'Pick a start date.' }),
  bio: z.string().max(160, 'Keep it under 160 characters.'),
  notifications: z.boolean(),
  acceptPolicy: z.boolean().refine((value) => value, 'Accept the policy to continue.'),
});

type FormInput = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;

const MANAGERS: readonly ComboboxOption[] = [
  { value: 'emp-001', label: 'Ada Lovelace', keywords: ['EMP-001'] },
  { value: 'emp-002', label: 'Grace Hopper', keywords: ['EMP-002'] },
  { value: 'emp-003', label: 'Alan Turing', keywords: ['EMP-003'] },
  { value: 'emp-004', label: 'Katherine Johnson', keywords: ['EMP-004'], disabled: true },
];

/** Shows `useFormField()` state for the field it sits in. */
function FieldState() {
  const { isDirty, invalid } = useFormField();
  return (
    <span className="text-muted-foreground font-mono text-xs">
      dirty: {String(isDirty)} · invalid: {String(invalid)}
    </span>
  );
}

function ProfileForm() {
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: '',
      email: '',
      department: '',
      managerId: '',
      employmentType: '',
      bio: '',
      notifications: true,
      acceptPolicy: false,
    },
  });

  const onSubmit = (values: FormOutput) => {
    toast.success('Profile saved', {
      description: `${values.fullName} · ${values.employmentType} · starts ${values.startDate.toDateString()}`,
    });
    form.reset();
  };

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={(event) => {
          void form.handleSubmit(onSubmit)(event);
        }}
        className="grid gap-5 md:grid-cols-2"
      >
        <FormField
          control={form.control}
          name="fullName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Full name</FormLabel>
              <FormControl>
                <Input autoComplete="name" placeholder="Ada Lovelace" {...field} />
              </FormControl>
              <FieldState />
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Work email</FormLabel>
              <FormControl>
                <Input type="email" autoComplete="email" placeholder="ada@acme.test" {...field} />
              </FormControl>
              <FormDescription>Used for leave and approval notifications.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="department"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Department</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger className="w-full" onBlur={field.onBlur}>
                    <SelectValue placeholder="Select a department" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Engineering</SelectLabel>
                    <SelectItem value="platform">Platform</SelectItem>
                    <SelectItem value="product">Product</SelectItem>
                  </SelectGroup>
                  <SelectSeparator />
                  <SelectGroup>
                    <SelectLabel>Operations</SelectLabel>
                    <SelectItem value="people">People</SelectItem>
                    <SelectItem value="finance">Finance</SelectItem>
                    <SelectItem value="legal" disabled>
                      Legal (archived)
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="managerId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Manager</FormLabel>
              <FormControl>
                <Combobox
                  options={MANAGERS}
                  value={field.value === '' ? null : field.value}
                  onValueChange={(value) => {
                    field.onChange(value ?? '');
                  }}
                  onBlur={field.onBlur}
                  placeholder="Search people…"
                  searchPlaceholder="Name or employee code"
                />
              </FormControl>
              <FormDescription>Combobox: searchable, clears on re-select.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="startDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Start date</FormLabel>
              <FormControl>
                <DatePicker
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="employmentType"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Employment type</FormLabel>
              <FormControl>
                <RadioGroup
                  value={field.value}
                  onValueChange={field.onChange}
                  className="flex flex-wrap gap-4"
                >
                  {EMPLOYMENT_TYPES.map((type) => (
                    <div key={type} className="flex items-center gap-2">
                      <RadioGroupItem value={type} id={`employment-${type}`} />
                      <Label htmlFor={`employment-${type}`} className="font-normal capitalize">
                        {type.replace('-', ' ')}
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="bio"
          render={({ field }) => (
            <FormItem className="md:col-span-2">
              <FormLabel>Short bio</FormLabel>
              <FormControl>
                <Textarea rows={3} placeholder="A sentence or two about you" {...field} />
              </FormControl>
              <FormDescription>{field.value.length}/160 characters.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="notifications"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between gap-4 rounded-md border p-3">
              <div className="space-y-0.5">
                <FormLabel>Email notifications</FormLabel>
                <FormDescription>Switch: approvals and reminders.</FormDescription>
              </div>
              <FormControl>
                <Switch checked={field.value} onCheckedChange={field.onChange} />
              </FormControl>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="acceptPolicy"
          render={({ field }) => (
            <FormItem className="rounded-md border p-3">
              <div className="flex items-start gap-3">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={(checked) => {
                      field.onChange(checked === true);
                    }}
                  />
                </FormControl>
                <div className="space-y-0.5">
                  <FormLabel>I accept the data policy</FormLabel>
                  <FormDescription>Checkbox, required.</FormDescription>
                </div>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex gap-3 md:col-span-2">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            Save profile
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              form.reset();
            }}
          >
            Reset
          </Button>
          <Input
            disabled
            placeholder="Disabled input"
            className="ml-auto hidden max-w-48 sm:block"
          />
        </div>
      </form>
    </Form>
  );
}

export function FormSection() {
  const [day, setDay] = useState<Date | undefined>(() => new Date());
  const [range, setRange] = useState<DateRange | undefined>(undefined);

  return (
    <GallerySection
      id="forms"
      title="Forms and date pickers"
      description="React Hook Form with a Zod resolver: submit the empty form to see the error states."
    >
      <Specimen
        title="Profile form"
        components="Form · FormField · FormItem · FormLabel · FormControl · FormDescription · FormMessage · useFormField · Input · Textarea · Select · Combobox · RadioGroup · Switch · Checkbox · DatePicker"
        wide
      >
        <ProfileForm />
      </Specimen>

      <Specimen title="Calendar" components="Calendar mode=single">
        <Calendar
          mode="single"
          selected={day}
          onSelect={setDay}
          className="border-border w-fit rounded-md border"
        />
      </Specimen>

      <Specimen title="Date range" components="DateRangePicker · DatePicker (disabled)">
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="gallery-range">Leave dates</Label>
            <DateRangePicker id="gallery-range" value={range} onValueChange={setRange} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="gallery-disabled-date">Disabled</Label>
            <DatePicker id="gallery-disabled-date" disabled />
          </div>
        </div>
      </Specimen>
    </GallerySection>
  );
}
