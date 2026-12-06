import type { Metadata } from 'next';
import { ForbiddenScreen } from '@/shell/ForbiddenScreen';

export const metadata: Metadata = { title: 'Access denied' };

/**
 * 403. `PermissionGuard` renders the same screen in place (the URL stays); this route is
 * for explicit links. `/403` redirects here (next.config.ts).
 */
export default function ForbiddenPage() {
  return <ForbiddenScreen />;
}
