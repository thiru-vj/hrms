'use client';

import { useServicesState, useSwitchMode } from '@hrms/app-core';
import type { AppError } from '@hrms/data-access';
import { Button } from '@hrms/ui-web';
import { env } from '@/config/env';
import { AuthNotice } from './AuthNotice';

export interface ModeUnavailableNoticeProps {
  error: AppError;
}

/**
 * The selected mode's services could not be built (doc 11 §8.3): explain it, offer a retry
 * and "Try demo mode". Never falls back to demo by itself.
 */
export function ModeUnavailableNotice({ error }: ModeUnavailableNoticeProps) {
  const { mode, retry } = useServicesState();
  const switchMode = useSwitchMode();
  const notConfigured = error.code === 'LIVE_NOT_CONFIGURED';
  const canTryDemo = mode !== 'demo' && env.dataModes.includes('demo');

  return (
    <AuthNotice
      tone={notConfigured ? 'info' : 'error'}
      title={
        notConfigured ? 'Live backend not configured yet — try Demo mode' : 'Server unavailable'
      }
      action={
        <>
          {canTryDemo ? (
            <Button
              size="sm"
              disabled={switchMode.isPending}
              onClick={() => {
                switchMode.mutate('demo');
              }}
            >
              Try demo mode
            </Button>
          ) : null}
          {notConfigured ? null : (
            <Button size="sm" variant="outline" onClick={() => void retry()}>
              Try again
            </Button>
          )}
        </>
      }
    >
      {error.message}
    </AuthNotice>
  );
}
