/**
 * Motion tokens (doc 09 §5). Durations in ms. All motion is disabled under
 * `prefers-reduced-motion` (the generated CSS sets every duration to 0ms).
 */
export const motion = {
  duration: {
    hover: 150,
    popover: 200,
    sheet: 250,
  },
  easing: {
    out: 'cubic-bezier(0.16, 1, 0.3, 1)',
  },
} as const;
