import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DesignSystemGallery } from '@/features/design-system';
import { PageHeader } from '@/shared/components/PageHeader';

export const metadata: Metadata = { title: 'Design system', robots: { index: false } };

/**
 * Served at `/_dev/design-system`: the `%5F` prefix escapes the underscore, because
 * `_folder` would make it a private (non-routable) folder in the App Router.
 */
export default function DesignSystemPage() {
  if (process.env.NODE_ENV === 'production') notFound();

  return (
    <div className="space-y-8">
      <PageHeader
        title="Design system"
        description="Development-only showcase of the tokens and every @hrms/ui-web component. Use the theme menu in the top bar to check light and dark."
      />
      <DesignSystemGallery />
    </div>
  );
}
