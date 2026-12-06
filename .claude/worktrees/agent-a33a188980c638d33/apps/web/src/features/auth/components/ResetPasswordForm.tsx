'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useResetPassword } from '@hrms/app-core';
import {
  Button,
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Spinner,
} from '@hrms/ui-web';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { routes } from '@/lib/routes';
import { resetPasswordSchema } from '../schemas';
import type { ResetPasswordValues } from '../schemas';
import { AuthNotice } from './AuthNotice';
import { GuestOnly } from './GuestOnly';
import { PasswordModeNotice } from './PasswordModeNotice';
import { applyServerErrors } from './form-errors';

type ResetPasswordOutput = z.output<typeof resetPasswordSchema>;

function ResetPasswordFields({ token }: { token: string }) {
  const resetPassword = useResetPassword();
  const form = useForm<ResetPasswordValues, unknown, ResetPasswordOutput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, newPassword: '', confirmPassword: '' },
  });
  const errors = form.formState.errors;
  const rootError = errors.root?.message ?? errors.token?.message;

  const onSubmit = async ({ token: resetToken, newPassword }: ResetPasswordOutput) => {
    try {
      await resetPassword.mutateAsync({ token: resetToken, newPassword });
    } catch (error) {
      applyServerErrors(form, error, ['newPassword']);
    }
  };

  if (resetPassword.isSuccess) {
    return (
      <AuthNotice
        title="Password updated"
        action={
          <Button asChild size="sm">
            <Link href={routes.login()}>Sign in</Link>
          </Button>
        }
      >
        Your password was changed. Sign in with the new password.
      </AuthNotice>
    );
  }

  return (
    <Form {...form}>
      <form
        noValidate
        aria-label="Reset password"
        className="flex flex-col gap-4"
        onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
      >
        <FormField
          control={form.control}
          name="newPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel>New password</FormLabel>
              <FormControl>
                <Input type="password" autoComplete="new-password" {...field} />
              </FormControl>
              <FormDescription>At least 12 characters. Avoid common passwords.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="confirmPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Confirm new password</FormLabel>
              <FormControl>
                <Input type="password" autoComplete="new-password" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {rootError ? (
          <AuthNotice tone="error" title="Could not reset the password">
            {errors.token ? 'This reset link is invalid. Request a new one.' : rootError}
          </AuthNotice>
        ) : null}
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? <Spinner size="sm" label="Saving" /> : null}
          Set new password
        </Button>
      </form>
    </Form>
  );
}

/** "Reset password" page content: choose a new password with the `?token=` from the email. */
export function ResetPasswordForm() {
  const token = useSearchParams().get('token') ?? '';
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight">Reset password</h1>
        <p className="text-muted-foreground text-sm">Choose a new password for your account.</p>
      </div>
      <GuestOnly>
        <div className="flex flex-col gap-4">
          <PasswordModeNotice />
          {token ? null : (
            <AuthNotice tone="error" title="Reset link incomplete">
              This page needs the link from the reset email.{' '}
              <Link href={routes.forgotPassword} className="text-primary underline">
                Request a new link
              </Link>
              .
            </AuthNotice>
          )}
          <ResetPasswordFields token={token} />
          <Button asChild variant="link" size="sm">
            <Link href={routes.login()}>Back to sign in</Link>
          </Button>
        </div>
      </GuestOnly>
    </div>
  );
}
