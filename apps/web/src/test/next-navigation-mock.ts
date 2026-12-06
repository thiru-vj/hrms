import { vi } from 'vitest';

/**
 * A controllable `next/navigation` for component tests:
 * `vi.mock('next/navigation', () => import('@/test/next-navigation-mock'));`
 * then set `navigationState.pathname` / `.search` and assert on `router.replace`.
 */
export const navigationState = { pathname: '/', search: '' };

export const router = {
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
  prefetch: vi.fn(),
};

export function resetNavigation(pathname = '/', search = ''): void {
  navigationState.pathname = pathname;
  navigationState.search = search;
  for (const fn of Object.values(router)) fn.mockReset();
}

export const usePathname = () => navigationState.pathname;
export const useRouter = () => router;
export const useSearchParams = () => new URLSearchParams(navigationState.search);
export const redirect = vi.fn();
export const notFound = vi.fn();
