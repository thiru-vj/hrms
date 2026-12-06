'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useChangePassword, useDataMode, useMySessions, useRevokeSession } from '@hrms/app-core';
import type { ChangePasswordInput } from '@hrms/data-access';
import type { Session } from '@hrms/domain';
import { formatDateTime } from '@hrms/shared-utils';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Form,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@hrms/ui-web';
import { changePasswordSchema, type ChangePasswordForm } from '@hrms/validation';
import { Monitor, Smartphone, Bot } from 'lucide-react';
import { useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { FormRootError, TextField } from '@/features/employees';
import { ConfirmDialog, ErrorState, LoadingState } from '@/shared/components';
import { useServerFormErrors } from '@/shared/forms';

const passwordResolver = zodResolver(changePasswordSchema) as unknown as Resolver<
  ChangePasswordForm,
  unknown,
  ChangePasswordInput
>;

const EMPTY_PASSWORDS: ChangePasswordForm = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

function ChangePasswordCard() {
  const mode = useDataMode();
  const change = useChangePassword();
  const form = useForm<ChangePasswordForm, unknown, ChangePasswordInput>({
    resolver: passwordResolver,
    defaultValues: EMPTY_PASSWORDS,
  });
  const handleServerError = useServerFormErrors(form, {
    fields: ['currentPassword', 'newPassword', 'confirmPassword'],
  });

  async function onSubmit(values: ChangePasswordInput) {
    try {
      await change.mutateAsync({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      form.reset(EMPTY_PASSWORDS);
      toast.success('Password changed');
    } catch (error) {
      handleServerError(error);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Change password</CardTitle>
        <CardDescription>
          At least 12 characters. A long passphrase is easier to remember than symbols.
          {mode === 'demo'
            ? ' Demo accounts have no stored password: any current password is accepted, and nothing is saved.'
            : null}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form
            noValidate
            aria-label="Change password"
            className="grid max-w-md gap-4"
            onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
          >
            <TextField
              name="currentPassword"
              label="Current password"
              type="password"
              autoComplete="current-password"
            />
            <TextField
              name="newPassword"
              label="New password"
              type="password"
              autoComplete="new-password"
            />
            <TextField
              name="confirmPassword"
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
            />
            <FormRootError />
            <div>
              <Button
                type="submit"
                disabled={change.isPending}
                aria-busy={change.isPending || undefined}
              >
                {change.isPending ? <Spinner size="sm" label="Saving" /> : null}
                Change password
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

const CLIENT_ICON = { WEB: Monitor, MOBILE: Smartphone, MCP: Bot } as const;
const CLIENT_LABEL = { WEB: 'Web browser', MOBILE: 'Mobile app', MCP: 'AI assistant (MCP)' };

function SessionsCard({ timeZone }: { timeZone: string }) {
  const sessions = useMySessions();
  const revoke = useRevokeSession();
  const [target, setTarget] = useState<Session | null>(null);
  const when = (iso: string) => formatDateTime(iso, { timeZone, style: 'medium' });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Signed-in devices</CardTitle>
        <CardDescription>Sign out devices you no longer use.</CardDescription>
      </CardHeader>
      <CardContent>
        {sessions.data ? (
          <Table aria-label="Signed-in devices">
            <TableHeader>
              <TableRow>
                <TableHead>Device</TableHead>
                <TableHead>Signed in</TableHead>
                <TableHead>Last active</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.data.map((session) => {
                const Icon = CLIENT_ICON[session.clientType];
                return (
                  <TableRow key={session.id}>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        <Icon aria-hidden className="text-muted-foreground size-4" />
                        {session.userAgent ?? CLIENT_LABEL[session.clientType]}
                        {session.current ? <Badge tone="primary">This device</Badge> : null}
                      </span>
                    </TableCell>
                    <TableCell>{when(session.createdAt)}</TableCell>
                    <TableCell>{when(session.lastUsedAt)}</TableCell>
                    <TableCell className="text-right">
                      {session.current ? null : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setTarget(session);
                          }}
                        >
                          Sign out
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : sessions.error ? (
          <ErrorState error={sessions.error} onRetry={() => void sessions.refetch()} />
        ) : (
          <LoadingState label="Loading devices" />
        )}
        {sessions.data?.length === 1 ? (
          <p className="text-muted-foreground mt-3 text-sm">This is the only signed-in device.</p>
        ) : null}
      </CardContent>
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        title="Sign out this device?"
        description="It will need to sign in again."
        confirmLabel="Sign out"
        variant="destructive"
        onConfirm={async () => {
          if (target) await revoke.mutateAsync(target.id);
          toast.success('Device signed out');
        }}
      />
    </Card>
  );
}

/** Profile → Security: change password and signed-in devices. */
export function SecurityPanel({ timeZone }: { timeZone: string }) {
  return (
    <div className="grid gap-4">
      <ChangePasswordCard />
      <SessionsCard timeZone={timeZone} />
    </div>
  );
}
