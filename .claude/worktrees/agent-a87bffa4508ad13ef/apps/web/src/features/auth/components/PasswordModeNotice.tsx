'use client';

import { useServicesState } from '@hrms/app-core';
import { AuthNotice } from './AuthNotice';
import { ModeUnavailableNotice } from './ModeUnavailableNotice';

/**
 * Password reset exists in live mode only: in demo mode personas sign in without a password
 * (the adapter answers `NOT_SUPPORTED_IN_MODE`); in live mode the backend may be missing.
 */
export function PasswordModeNotice() {
  const { mode, status, error } = useServicesState();
  if (status === 'error' && error) return <ModeUnavailableNotice error={error} />;
  if (mode !== 'demo') return null;
  return (
    <AuthNotice title="Not available in demo mode">
      Password reset is not available in demo mode: demo personas sign in without a password. Go
      back to sign in and pick a persona, or switch to live mode.
    </AuthNotice>
  );
}
