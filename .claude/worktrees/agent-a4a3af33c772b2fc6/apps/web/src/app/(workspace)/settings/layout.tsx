import type { ReactNode } from 'react';
import { SettingsShell } from '@/features/settings';

/** `/settings/*`: section tabs above each settings page (each tab is permission-filtered). */
export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <SettingsShell>{children}</SettingsShell>;
}
