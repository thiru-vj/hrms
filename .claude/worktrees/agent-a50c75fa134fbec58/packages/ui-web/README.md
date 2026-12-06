# @hrms/ui-web

shadcn/ui-style design system components themed with `@hrms/ui-tokens` (Radix primitives via `radix-ui`, cva variants, `cn()` = clsx + tailwind-merge).

## Use

In the app's global stylesheet (it already includes Tailwind, `tw-animate-css` and the token variables):

```css
@import '@hrms/ui-web/styles.css';
@source '../src'; /* the app's own files, if Tailwind does not detect them */
```

```tsx
import { Button, StatusBadge, Toaster, toast } from '@hrms/ui-web';
```

Dark mode is the `.dark` class on `<html>` (next-themes `attribute="class"`). Fonts (`Inter Variable`, `JetBrains Mono`) are loaded by the app; the tokens only name them.

## Rules

- Colors through semantic token classes only: `bg-background`, `bg-surface`, `bg-elevated`, `text-foreground`, `text-muted-foreground`, `border-border`, `border-input`, `ring-ring`, `bg-primary` / `-hover` / `-soft` / `text-primary-foreground`, `bg-secondary` / `-soft` / `text-secondary-strong`, `bg-tertiary` / `-soft` / `text-tertiary-strong`, `bg-destructive` / `-soft` / `text-destructive-strong` / `text-destructive-foreground`, `chart-1…5`. Tailwind's palette is removed from the theme, and ESLint rejects palette classes and hex values in this package.
- Teal and amber text uses the `-strong` tokens. Filled buttons with text are primary or destructive only (doc 09 §4).
- Small muted text never sits on `bg-elevated` (fails AA in light).
- Non-Tailwind scales use the variable shorthand: `z-(--z-modal)`, `duration-(--duration-popover)`, `h-(--control-height-lg)`.
- `StatusBadge` is generic (`tone` + `label` + `icon`); domain status mapping lives in the features.

Preset: `web-library`. See [docs/architecture/02-monorepo-structure.md](../../docs/architecture/02-monorepo-structure.md) for the dependency rules this package must follow.
