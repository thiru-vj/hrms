'use client';

import { Button, IconButton, Spinner, buttonVariants, cn } from '@hrms/ui-web';
import type { ButtonSize, ButtonVariant } from '@hrms/ui-web';
import { Download, Pencil, Plus, Settings, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { routes } from '@/lib/routes';
import { GallerySection, Specimen } from './GalleryLayout';

const VARIANTS: readonly ButtonVariant[] = [
  'primary',
  'outline',
  'secondary-outline',
  'ghost',
  'destructive',
  'link',
];
const SIZES: readonly Exclude<ButtonSize, 'icon'>[] = ['sm', 'md', 'lg'];

export function ActionsSection() {
  return (
    <GallerySection
      id="actions"
      title="Actions"
      description="Solid buttons use primary or destructive only; teal appears as an outline (doc 09 §4)."
    >
      <Specimen title="Button variants" components="Button variant=…" wide>
        <div className="flex flex-wrap items-center gap-3">
          {VARIANTS.map((variant) => (
            <Button key={variant} variant={variant}>
              {variant}
            </Button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {VARIANTS.map((variant) => (
            <Button key={variant} variant={variant} disabled>
              {variant}
            </Button>
          ))}
        </div>
      </Specimen>

      <Specimen title="Sizes and icons" components="Button size=sm | md | lg | icon">
        <div className="flex flex-wrap items-center gap-3">
          {SIZES.map((size) => (
            <Button key={size} size={size}>
              <Plus aria-hidden />
              Size {size}
            </Button>
          ))}
          <Button size="icon" variant="outline" aria-label="Settings">
            <Settings aria-hidden />
          </Button>
        </div>
      </Specimen>

      <Specimen title="Icon buttons" components="IconButton size=sm | md | lg">
        <div className="flex flex-wrap items-center gap-3">
          <IconButton size="sm" aria-label="Edit (small)">
            <Pencil aria-hidden />
          </IconButton>
          <IconButton aria-label="Download (medium)" variant="outline">
            <Download aria-hidden />
          </IconButton>
          <IconButton size="lg" aria-label="Delete (large)" variant="destructive">
            <Trash2 aria-hidden />
          </IconButton>
        </div>
      </Specimen>

      <Specimen
        title="Links styled as buttons"
        components="Button asChild · buttonVariants() · cn()"
      >
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="outline">
            <Link href={routes.dashboard}>Button asChild</Link>
          </Button>
          <Link
            href={routes.dashboard}
            className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'text-primary')}
          >
            buttonVariants()
          </Link>
        </div>
      </Specimen>

      <Specimen title="Loading" components="Spinner size=sm | md | lg">
        <div className="flex flex-wrap items-center gap-4">
          <Spinner size="sm" />
          <Spinner />
          <Spinner size="lg" className="text-primary" />
          <Button disabled>
            <Spinner size="sm" label="Saving" />
            Saving…
          </Button>
        </div>
      </Specimen>
    </GallerySection>
  );
}
