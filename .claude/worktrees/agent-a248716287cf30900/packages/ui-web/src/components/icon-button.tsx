import { cn } from '../lib/cn';
import { Button, type ButtonProps } from './button';

const iconSizes = {
  sm: 'size-8',
  md: 'size-9',
  lg: 'size-10',
} as const;

export interface IconButtonProps extends Omit<ButtonProps, 'size'> {
  /** Required: an icon-only button needs an accessible name. */
  'aria-label': string;
  size?: keyof typeof iconSizes;
}

/** Square, icon-only button. `lg` is the 40px touch target. */
export function IconButton({
  size = 'md',
  variant = 'ghost',
  className,
  ...props
}: IconButtonProps) {
  return (
    <Button
      data-slot="icon-button"
      variant={variant}
      size="icon"
      className={cn(iconSizes[size], 'px-0', className)}
      {...props}
    />
  );
}
