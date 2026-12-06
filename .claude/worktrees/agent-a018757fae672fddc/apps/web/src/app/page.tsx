import { redirect } from 'next/navigation';
import { routes } from '@/lib/routes';

/** `/` → dashboard; the workspace AuthGuard sends anonymous users on to `/login?next=…`. */
export default function HomePage() {
  redirect(routes.dashboard);
}
