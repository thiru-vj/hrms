'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useLogin } from '@hrms/app-core';
import type { AppError, LoginInput } from '@hrms/data-access';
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
import { liveLoginSchema } from '../schemas';
import type { LiveLoginValues } from '../schemas';
import { AuthNotice } from './AuthNotice';
import { ModeUnavailableNotice } from './ModeUnavailableNotice';
import { applyServerErrors } from './form-errors';

export interface LiveLoginFormProps {
  /** Why live mode cannot be used right now (services failed to build), if it cannot. */
  unavailable: AppError | null;
}

/**
 * Live sign-in (doc 06): workspace, email and password, validated with `liveLoginSchema`.
 * Until the REST adapter exists (Stage C) the live services cannot be built, so the form
 * explains that inline and offers demo mode; it never crashes.
 */
export function LiveLoginForm({ unavailable }: LiveLoginFormProps) {
  const login = useLogin();
  const form = useForm<LiveLoginValues, unknown, LoginInput>({
    resolver: zodResolver(liveLoginSchema),
    defaultValues: { workspace: '', email: '', password: '' },
  });
  const rootError = form.formState.errors.root?.message;

  const onSubmit = async (values: LoginInput) => {
    if (unavailable) {
      form.setError('root', { message: unavailable.message });
      return;
    }
    try {
      await login.mutateAsync(values);
    } catch (error) {
      applyServerErrors(form, error, ['workspace', 'email', 'password']);
      form.resetField('password');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {unavailable ? <ModeUnavailableNotice error={unavailable} /> : null}
      <Form {...form}>
        <form
          noValidate
          aria-label="Live sign-in"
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
                  <Input
                    type="email"
                    autoComplete="username"
                    placeholder="you@company.com"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <div className="flex items-center justify-between">
                  <FormLabel>Password</FormLabel>
                  <Link
                    href={routes.forgotPassword}
                    className="text-primary text-sm underline-offset-4 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <FormControl>
                  <Input type="password" autoComplete="current-password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {rootError ? (
            <AuthNotice tone="error" title="Could not sign in">
              {rootError}
            </AuthNotice>
          ) : null}
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? <Spinner size="sm" label="Signing in" /> : null}
            Sign in
          </Button>
        </form>
      </Form>
    </div>
  );
}
