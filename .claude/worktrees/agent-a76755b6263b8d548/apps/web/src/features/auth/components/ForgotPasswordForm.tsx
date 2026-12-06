'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForgotPassword } from '@hrms/app-core';
import type { ForgotPasswordInput } from '@hrms/data-access';
import {
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Spinner,
} from '@hrms/ui-web';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { routes } from '@/lib/routes';
import { forgotPasswordSchema } from '../schemas';
import type { ForgotPasswordValues } from '../schemas';
import { AuthNotice } from './AuthNotice';
import { GuestOnly } from './GuestOnly';
import { PasswordModeNotice } from './PasswordModeNotice';
import { applyServerErrors } from './form-errors';

function ForgotPasswordFields() {
  const forgotPassword = useForgotPassword();
  const form = useForm<ForgotPasswordValues, unknown, ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { workspace: '', email: '' },
  });
  const rootError = form.formState.errors.root?.message;

  const onSubmit = async (values: ForgotPasswordInput) => {
    try {
      await forgotPassword.mutateAsync(values);
    } catch (error) {
      applyServerErrors(form, error, ['workspace', 'email']);
    }
  };

  if (forgotPassword.isSuccess) {
    return (
      <AuthNotice title="Check your email">
        If an account exists for that address, we sent a link to reset the password. The link
        expires soon, so use it shortly.
      </AuthNotice>
    );
  }

  return (
    <Form {...form}>
      <form
        noValidate
        aria-label="Forgot password"
        className="flex flex-col gap-4"
        onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
      >
        <FormField
          control={form.control}
          name="workspace"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Workspace</FormLabel>
              <FormControl>
                <Input autoComplete="organization" placeholder="acme" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input type="email" autoComplete="email" placeholder="you@company.com" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {rootError ? (
          <AuthNotice tone="error" title="Could not send the link">
            {rootError}
          </AuthNotice>
        ) : null}
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? <Spinner size="sm" label="Sending" /> : null}
          Send reset link
        </Button>
      </form>
    </Form>
  );
}

/** "Forgot password" page content: request a reset link (live mode). */
export function ForgotPasswordForm() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight">Forgot password</h1>
        <p className="text-muted-foreground text-sm">
          Enter your workspace and email, and we will send you a link to reset your password.
        </p>
      </div>
      <GuestOnly>
        <div className="flex flex-col gap-4">
          <PasswordModeNotice />
          <ForgotPasswordFields />
          <Button asChild variant="link" size="sm">
            <Link href={routes.login()}>Back to sign in</Link>
          </Button>
        </div>
      </GuestOnly>
    </div>
  );
}
