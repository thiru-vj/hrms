import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ComingSoon } from '@/shared/components/ComingSoon';
import { PageHeader } from '@/shared/components/PageHeader';

export const metadata: Metadata = { title: 'Design system', robots: { index: false } };

/**
 * Served at `/_dev/design-system`: the `%5F` prefix escapes the underscore, because
 * `_folder` would make it a private (non-routable) folder in the App Router.
 */

const swatches = [
  { name: 'background', className: 'bg-background text-foreground' },
  { name: 'surface', className: 'bg-surface text-foreground' },
  { name: 'elevated', className: 'bg-elevated text-foreground' },
  { name: 'primary', className: 'bg-primary text-primary-foreground' },
  { name: 'destructive', className: 'bg-destructive text-destructive-foreground' },
  { name: 'muted-foreground', className: 'bg-surface text-muted-foreground' },
] as const;

export default function DesignSystemPage() {
  if (process.env.NODE_ENV === 'production') notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Design system"
        description="Development-only showcase of tokens and @hrms/ui-web components, in light and dark."
      />
      <section aria-labelledby="tokens-heading" className="space-y-3">
        <h2 id="tokens-heading" className="text-foreground text-lg font-semibold">
          Semantic colors (temporary subset)
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {swatches.map(({ name, className }) => (
            <li
              key={name}
              className={`border-border flex h-20 items-end rounded-lg border p-3 font-mono text-xs ${className}`}
            >
              {name}
            </li>
          ))}
        </ul>
      </section>
      {/* TODO(post-merge): render every @hrms/ui-web component here (B04 "Done when"). */}
      <ComingSoon batch="B04">
        The component gallery is wired once @hrms/ui-web is merged into this branch.
      </ComingSoon>
    </div>
  );
}
