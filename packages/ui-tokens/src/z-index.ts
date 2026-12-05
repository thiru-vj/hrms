/** Stacking order (doc 09 §5). */
export const zIndex = {
  dropdown: 50,
  sticky: 60,
  overlay: 70,
  modal: 80,
  toast: 90,
} as const;

export type ZIndexToken = keyof typeof zIndex;
