/** Spacing scale on a 4px grid (doc 09 §5). Values in px. */
export const spacing = [0, 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64] as const;

/** Base unit of the grid (Tailwind's `--spacing` multiplier), in px. */
export const spacingUnit = 4;

/** Control heights in px (doc 09 §5). `lg` is the minimum touch target. */
export const controlHeight = {
  sm: 32,
  md: 36,
  lg: 40,
} as const;
