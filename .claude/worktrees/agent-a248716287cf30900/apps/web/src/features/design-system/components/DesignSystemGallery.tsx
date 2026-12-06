'use client';

import { Badge, Separator } from '@hrms/ui-web';
import { GALLERY_CATEGORIES } from '../catalog';
import { ActionsSection } from './ActionsSection';
import { DataDisplaySection } from './DataDisplaySection';
import { FormSection } from './FormSection';
import { LayoutSection } from './LayoutSection';
import { OverlaysSection } from './OverlaysSection';
import { PagePrimitivesSection } from './PagePrimitivesSection';
import { TokensSection } from './TokensSection';

const TABLE_OF_CONTENTS = [
  { id: 'tokens', title: 'Tokens' },
  ...GALLERY_CATEGORIES.map(({ id, title }) => ({ id, title })),
  { id: 'page-primitives', title: 'Page primitives' },
  { id: 'exports', title: 'Export index' },
];

/** Every export of @hrms/ui-web, by category; internal parts are marked. */
function ExportIndex() {
  return (
    <section id="exports" aria-labelledby="exports-heading" className="scroll-mt-20 space-y-4">
      <div className="space-y-1">
        <h2 id="exports-heading" className="text-foreground text-xl font-semibold tracking-tight">
          Export index
        </h2>
        <p className="text-muted-foreground text-sm">
          All value exports of <code className="font-mono">@hrms/ui-web</code>. Muted ones are
          composed inside other parts (portals, overlays) or mounted once at the root.
        </p>
      </div>
      <dl className="space-y-4">
        {GALLERY_CATEGORIES.map((category) => (
          <div key={category.id} className="space-y-2">
            <dt className="text-foreground text-sm font-medium">
              <a href={`#${category.id}`} className="hover:text-primary">
                {category.title}
              </a>{' '}
              <span className="text-muted-foreground font-normal">({category.exports.length})</span>
            </dt>
            <dd className="flex flex-wrap gap-1.5">
              {category.exports.map((name) => (
                <Badge
                  key={name}
                  tone={category.internal?.includes(name) ? 'muted' : 'neutral'}
                  className="font-mono"
                >
                  {name}
                </Badge>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Development-only showcase of the tokens, every @hrms/ui-web component and the shared page primitives. */
export function DesignSystemGallery() {
  return (
    <div className="space-y-10">
      <nav aria-label="Gallery sections">
        <ul className="flex flex-wrap gap-2">
          {TABLE_OF_CONTENTS.map(({ id, title }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="border-border bg-surface text-foreground hover:bg-elevated focus-visible:ring-ring inline-flex h-8 items-center rounded-full border px-3 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                {title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <TokensSection />
      <Separator />
      <ActionsSection />
      <Separator />
      <FormSection />
      <Separator />
      <DataDisplaySection />
      <Separator />
      <OverlaysSection />
      <Separator />
      <LayoutSection />
      <Separator />
      <PagePrimitivesSection />
      <Separator />
      <ExportIndex />
    </div>
  );
}
