import { Card, CardContent, CardDescription, CardHeader, CardTitle, cn } from '@hrms/ui-web';
import type { ReactNode } from 'react';

interface GallerySectionProps {
  id: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}

/** One gallery category: an h2 and a grid of specimens. */
export function GallerySection({ id, title, description, children }: GallerySectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-20 space-y-4">
      <div className="space-y-1">
        <h2 id={`${id}-heading`} className="text-foreground text-xl font-semibold tracking-tight">
          {title}
        </h2>
        {description ? <p className="text-muted-foreground text-sm">{description}</p> : null}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">{children}</div>
    </section>
  );
}

interface SpecimenProps {
  title: string;
  /** Component names shown under the title. */
  components?: string;
  /** Span both grid columns. */
  wide?: boolean;
  className?: string;
  children: ReactNode;
}

/** A card demonstrating one component (or a small family of them). */
export function Specimen({ title, components, wide = false, className, children }: SpecimenProps) {
  return (
    <Card className={cn('gap-4 py-5', wide && 'lg:col-span-2')}>
      <CardHeader className="px-5">
        <CardTitle className="text-base">{title}</CardTitle>
        {components ? (
          <CardDescription className="font-mono text-xs">{components}</CardDescription>
        ) : null}
      </CardHeader>
      <CardContent className={cn('px-5', className)}>{children}</CardContent>
    </Card>
  );
}
