import { redirect } from 'next/navigation';
import { routes } from '@/lib/routes';

/** `/settings` opens the first section (admin only, via its route permission). */
export default function SettingsIndexRoute() {
  redirect(routes.settings.company);
}
