import { cn } from '@hrms/ui-web';
import { appConfig } from '@/config/app.config';

export interface BrandMarkProps {
  /** Show the product name next to the mark (hidden in the collapsed sidebar). */
  showName?: boolean;
  className?: string;
}

/** Product mark: a primary tile with the initial, plus the product name. */
export function BrandMark({ showName = true, className }: BrandMarkProps) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-2', className)}>
      <span
        aria-hidden
        className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-md text-base font-bold"
      >
        {appConfig.shortName.charAt(0)}
      </span>
      <span
        className={cn(
          'text-foreground truncate text-lg font-semibold tracking-tight',
          !showName && 'sr-only',
        )}
      >
        {appConfig.name}
      </span>
    </span>
  );
}
