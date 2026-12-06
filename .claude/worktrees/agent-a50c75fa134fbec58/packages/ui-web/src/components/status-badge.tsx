import type { ComponentProps, ComponentType, SVGProps } from 'react';
import { Badge, type BadgeTone } from './badge';

export interface StatusBadgeProps extends Omit<ComponentProps<'span'>, 'children'> {
  tone: BadgeTone;
  label: string;
  /** Optional icon component, e.g. a lucide icon. Decorative: the label carries the meaning. */
  icon?: ComponentType<SVGProps<SVGSVGElement>> | undefined;
}

/**
 * Generic status pill: tone + label + optional icon. Deliberately domain-agnostic; the
 * mapping from domain statuses (PENDING, APPROVED…) to tone / icon / label lives in the
 * feature layer, so this package never imports a domain package.
 *
 * Status → tone convention (doc 09 §3): approved/present → success; pending/late → warning;
 * rejected/absent → danger; cancelled/inactive → muted; info → primary.
 */
export function StatusBadge({ tone, label, icon: Icon, ...props }: StatusBadgeProps) {
  return (
    <Badge data-slot="status-badge" tone={tone} {...props}>
      {Icon && <Icon data-slot="status-badge-icon" aria-hidden="true" focusable="false" />}
      {label}
    </Badge>
  );
}
