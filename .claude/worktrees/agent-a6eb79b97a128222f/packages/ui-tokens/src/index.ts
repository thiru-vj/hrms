/**
 * Public surface of @hrms/ui-tokens.
 *
 * - Web: import the generated CSS variables with `@import "@hrms/ui-tokens/tokens.css"`
 *   (already done by `@hrms/ui-web/styles.css`).
 * - React Native (future) and charts: use the typed `tokens` object below.
 */
import { colors } from './colors';
import { motion } from './motion';
import { radius } from './radius';
import { shadows } from './shadows';
import { controlHeight, spacing, spacingUnit } from './spacing';
import { typography } from './typography';
import { zIndex } from './z-index';

export { colors, type ColorToken, type ColorTokens, type Hex, type ThemeName } from './colors';
export { AA_TEXT, contrastRatio, relativeLuminance } from './contrast';
export { cssVar, renderTokensCss, toCssName } from './css';
export { motion } from './motion';
export { radius, type RadiusToken } from './radius';
export { shadows, type ShadowTokens } from './shadows';
export { controlHeight, spacing, spacingUnit } from './spacing';
export { typography, type FontSizeToken } from './typography';
export { zIndex, type ZIndexToken } from './z-index';

/** Every token in one plain, typed object (numbers are px / ms). */
export const tokens = {
  colors,
  shadows,
  typography,
  spacing,
  spacingUnit,
  controlHeight,
  radius,
  motion,
  zIndex,
} as const;

export type Tokens = typeof tokens;
