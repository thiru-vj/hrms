import type { ThemeName } from './colors';

export interface ShadowTokens {
  sm: string;
  md: string;
  lg: string;
}

/**
 * Elevation shadows (doc 09 §5). Dark shadows are deliberately weak: in dark mode
 * elevation comes from the surface step (background → surface → elevated) plus a 1px border.
 */
export const shadows: Readonly<Record<ThemeName, Readonly<ShadowTokens>>> = {
  light: {
    sm: '0 1px 2px rgb(15 23 42 / 0.06)',
    md: '0 4px 12px rgb(15 23 42 / 0.08)',
    lg: '0 12px 32px rgb(15 23 42 / 0.12)',
  },
  dark: {
    sm: '0 1px 2px rgb(0 0 0 / 0.2)',
    md: '0 4px 12px rgb(0 0 0 / 0.24)',
    lg: '0 12px 32px rgb(0 0 0 / 0.32)',
  },
};
