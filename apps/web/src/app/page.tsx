import { redirect } from 'next/navigation';
import { routes } from '@/lib/routes';

/** `/` → dashboard. TODO(post-merge, B10): the AuthGuard sends anonymous users on to /login. */
export default function HomePage() {
  redirect(routes.dashboard);
}
