'use client';

import { usePersonas } from '@hrms/app-core';
import type { PersonaKey } from '@hrms/domain';
import { Avatar, AvatarFallback, Badge, Button, Skeleton, Spinner, cn } from '@hrms/ui-web';
import { ArrowRight, Check, ShieldCheck } from 'lucide-react';
import { roleLabel, roleTone } from '@/lib/roles';
import { AuthNotice } from './AuthNotice';

export interface DemoPersonaPickerProps {
  /** Sign in as the persona (the login flow's mutation). */
  onPick: (persona: PersonaKey) => void;
  /** The persona being signed in, if any (spinner on its card; others disabled). */
  pending: PersonaKey | null;
  /** Message of a failed sign-in. */
  error?: string | null;
}

/**
 * Demo sign-in (doc 11 §5.4): one card per persona from `auth.listPersonas()` with the
 * role, name, title and "what you can try". Clicking a card signs in; no password.
 */
export function DemoPersonaPicker({ onPick, pending, error }: DemoPersonaPickerProps) {
  const personas = usePersonas();

  if (personas.isPending) {
    return (
      <div role="status" aria-label="Loading demo personas" className="flex flex-col gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (personas.isError) {
    return (
      <AuthNotice
        tone="error"
        title="Could not load the demo personas"
        action={
          <Button size="sm" variant="outline" onClick={() => void personas.refetch()}>
            Try again
          </Button>
        }
      >
        {personas.error.message}
      </AuthNotice>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <ul aria-label="Demo personas" className="flex flex-col gap-3">
        {personas.data.map((persona) => {
          const isPending = pending === persona.key;
          const descriptionId = `persona-${persona.key}-description`;
          return (
            <li key={persona.key}>
              <button
                type="button"
                aria-label={`Sign in as ${persona.displayName} (${roleLabel(persona.role)})`}
                aria-describedby={descriptionId}
                aria-busy={isPending}
                disabled={pending !== null}
                onClick={() => {
                  onPick(persona.key);
                }}
                className={cn(
                  'group border-border bg-surface flex w-full flex-col gap-2 rounded-lg border p-4 text-left transition-colors',
                  'hover:border-primary hover:bg-elevated focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none',
                  'disabled:cursor-not-allowed disabled:opacity-60',
                  isPending && 'border-primary disabled:opacity-100',
                )}
              >
                <span className="flex items-center gap-3">
                  <Avatar className="size-9">
                    <AvatarFallback name={persona.displayName} className="text-xs" />
                  </Avatar>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-foreground truncate font-medium">
                      {persona.displayName}
                    </span>
                    <span className="text-muted-foreground truncate text-xs">
                      {persona.jobTitle} · {persona.departmentName}
                    </span>
                  </span>
                  <Badge tone={roleTone(persona.role)}>
                    <ShieldCheck aria-hidden />
                    {roleLabel(persona.role)}
                  </Badge>
                </span>
                <span id={descriptionId} className="flex flex-col gap-1.5">
                  <span className="text-muted-foreground text-sm">{persona.description}</span>
                  <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                    What you can try
                  </span>
                  {persona.highlights.map((highlight) => (
                    <span key={highlight} className="text-foreground flex gap-2 text-sm">
                      <Check aria-hidden className="text-secondary mt-0.5 size-4 shrink-0" />
                      {highlight}
                    </span>
                  ))}
                </span>
                <span className="text-primary flex items-center gap-1 text-sm font-medium">
                  {isPending ? (
                    <>
                      <Spinner size="sm" label={`Signing in as ${persona.displayName}`} />
                      Signing in…
                    </>
                  ) : (
                    <>
                      Continue as {persona.displayName.split(' ')[0]}
                      <ArrowRight
                        aria-hidden
                        className="size-4 transition-transform group-hover:translate-x-0.5"
                      />
                    </>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {error ? (
        <AuthNotice tone="error" title="Sign-in failed">
          {error}
        </AuthNotice>
      ) : null}
      <p className="text-muted-foreground text-center text-xs">
        Demo data stays in your browser. Nothing is sent to a server.
      </p>
    </div>
  );
}
