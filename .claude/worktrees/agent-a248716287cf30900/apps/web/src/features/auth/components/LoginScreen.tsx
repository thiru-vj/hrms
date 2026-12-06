'use client';

import type { DataMode } from '@hrms/app-core';
import { Separator, Spinner } from '@hrms/ui-web';
import { useLoginFlow } from '../hooks/useLoginFlow';
import { DemoPersonaPicker } from './DemoPersonaPicker';
import { GuestOnly } from './GuestOnly';
import { LiveLoginForm } from './LiveLoginForm';
import { ModeSelector } from './ModeSelector';
import { ModeUnavailableNotice } from './ModeUnavailableNotice';

export interface LoginScreenProps {
  /** Modes to offer. Default: `NEXT_PUBLIC_DATA_MODES`. */
  modes?: readonly DataMode[];
}

function ModeContent({ modes }: LoginScreenProps) {
  const flow = useLoginFlow(modes);
  const { mode, servicesStatus, servicesError, loginAsPersona } = flow;

  let content;
  if (servicesStatus === 'loading') {
    content = (
      <div className="text-muted-foreground flex min-h-48 items-center justify-center gap-2 text-sm">
        <Spinner size="sm" label={`Loading ${mode} mode`} />
        <span aria-hidden>Loading {mode} mode…</span>
      </div>
    );
  } else if (mode === 'live') {
    content = <LiveLoginForm unavailable={servicesStatus === 'error' ? servicesError : null} />;
  } else if (servicesStatus === 'error' && servicesError) {
    content = <ModeUnavailableNotice error={servicesError} />;
  } else {
    content = (
      <DemoPersonaPicker
        onPick={(persona) => {
          loginAsPersona.mutate(persona);
        }}
        pending={loginAsPersona.isPending ? loginAsPersona.variables : null}
        error={loginAsPersona.error?.message ?? null}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {flow.modes.length > 1 ? (
        <ModeSelector
          modes={flow.modes}
          value={mode}
          onChange={flow.selectMode}
          disabled={flow.switching || loginAsPersona.isPending}
        />
      ) : null}
      {content}
    </div>
  );
}

/**
 * The entry page (doc 11 §5.1, §8): a `Demo | Live` selector (enabled modes only; the
 * last choice, else `NEXT_PUBLIC_DEFAULT_MODE`), demo persona cards or the live form.
 * After sign-in the user goes to `?next=` or the dashboard.
 */
export function LoginScreen({ modes }: LoginScreenProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-muted-foreground text-sm">
          Choose a mode, then sign in to your HR workspace.
        </p>
      </div>
      <Separator />
      <GuestOnly>
        <ModeContent {...(modes ? { modes } : {})} />
      </GuestOnly>
    </div>
  );
}
