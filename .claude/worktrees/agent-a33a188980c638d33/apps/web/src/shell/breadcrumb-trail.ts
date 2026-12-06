import type { Route } from 'next';
import { devNavigation, navigation } from './navigation';

export interface Crumb {
  /** Cumulative path of this crumb, e.g. `/employees/42`. */
  href: Route;
  label: string;
  /** The last crumb: the current page. */
  isCurrent: boolean;
  /** Whether the crumb links somewhere (only paths known to have a page do). */
  isLink: boolean;
}

/** Path → label of every navigation destination. */
const navLabels = new Map<string, string>(
  [...navigation, ...devNavigation].map((item) => [item.href, item.label]),
);

/** Labels for path segments that are not navigation destinations themselves. */
const SEGMENT_LABELS: Readonly<Record<string, string>> = {
  _dev: 'Development',
  settings: 'Settings',
  new: 'New',
  edit: 'Edit',
  forbidden: 'Access denied',
};

/** `leave-types` → `Leave types`; other values (ids) are only URL-decoded. */
function humanize(segment: string): string {
  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    // Malformed escape: show the raw segment.
  }
  if (!/^[a-z]+(-[a-z]+)*$/.test(decoded)) return decoded;
  const words = decoded.replaceAll('-', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Breadcrumb trail for a pathname. Labels come from (in order) `overrides` (set by detail
 * pages through `useBreadcrumbLabel`), the navigation config, known segment names, and
 * finally the humanized segment. A crumb links only when it is not the current page and
 * the path has a page: a navigation destination or a detail page directly below one.
 */
export function buildBreadcrumbs(
  pathname: string,
  overrides: Readonly<Record<string, string>> = {},
): Crumb[] {
  const segments = pathname.split('/').filter(Boolean);
  return segments.map((segment, index) => {
    const parent = `/${segments.slice(0, index).join('/')}`;
    const path = `/${segments.slice(0, index + 1).join('/')}`;
    const isCurrent = index === segments.length - 1;
    return {
      href: path as Route,
      label: overrides[path] ?? navLabels.get(path) ?? SEGMENT_LABELS[segment] ?? humanize(segment),
      isCurrent,
      isLink: !isCurrent && (navLabels.has(path) || navLabels.has(parent)),
    };
  });
}
