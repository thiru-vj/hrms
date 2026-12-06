/** Shared class fragments so every interactive control looks and behaves the same. */

/** Keyboard focus ring (doc 09: the ring is the primary color). */
export const focusRing =
  'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** Text fields: surface background (muted placeholder text fails AA on `elevated` in light). */
export const fieldBase =
  'w-full min-w-0 rounded-md border border-input bg-surface text-base text-foreground shadow-sm transition-colors placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive';

/** Floating panels (popover, menus, select). */
export const floatingPanel =
  'rounded-md border border-border bg-surface text-foreground shadow-md outline-none';

/** Enter / exit animation for Radix floating content (tw-animate-css). */
export const floatingMotion =
  'duration-(--duration-popover) data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2';

/**
 * Portalled floating content (popover, select, menus, tooltip) sits on the modal layer,
 * not the lower `--z-dropdown` layer: Radix portals it to <body>, so it must stack above
 * an open dialog when used inside one. Equal z-index lets DOM order decide.
 */
export const floatingLayer = 'z-(--z-modal)';

/** Menu-like rows (dropdown items, select options, command items). */
export const menuItem =
  'relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-base outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4';
