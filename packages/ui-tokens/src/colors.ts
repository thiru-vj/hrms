/**
 * Color tokens (doc 09 §1–§3). The only place in the repo where raw hex values live.
 *
 * Text rules (doc 09 §4):
 * - teal (secondary) and amber (tertiary) text always uses the `-strong` tokens;
 * - solid filled buttons with text use primary or destructive only.
 */

export type Hex = `#${string}`;

export interface ColorTokens {
  /* Neutrals */
  background: Hex;
  surface: Hex;
  elevated: Hex;
  foreground: Hex;
  mutedForeground: Hex;
  border: Hex;
  input: Hex;
  ring: Hex;

  /* Brand 1: indigo (primary actions, links, focus) */
  primary: Hex;
  primaryHover: Hex;
  primarySoft: Hex;
  primaryForeground: Hex;

  /* Brand 2: teal (success / present / approved) */
  secondary: Hex;
  secondaryHover: Hex;
  secondarySoft: Hex;
  secondaryForeground: Hex;
  secondaryStrong: Hex;

  /* Brand 3: amber (warning / pending / late) */
  tertiary: Hex;
  tertiaryHover: Hex;
  tertiarySoft: Hex;
  tertiaryForeground: Hex;
  tertiaryStrong: Hex;

  /* Functional: errors and destructive actions */
  destructive: Hex;
  destructiveForeground: Hex;
  destructiveSoft: Hex;
  destructiveStrong: Hex;

  /* Chart series */
  chart1: Hex;
  chart2: Hex;
  chart3: Hex;
  chart4: Hex;
  chart5: Hex;
}

export type ColorToken = keyof ColorTokens;
export type ThemeName = 'light' | 'dark';

type BaseColors = Omit<ColorTokens, 'ring' | 'chart1' | 'chart2' | 'chart3' | 'chart4' | 'chart5'>;

const light: BaseColors = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  elevated: '#F1F5F9',
  foreground: '#172033',
  mutedForeground: '#64748B',
  border: '#E2E8F0',
  input: '#E2E8F0',

  primary: '#4F46E5',
  primaryHover: '#4338CA',
  primarySoft: '#EEF2FF',
  primaryForeground: '#FFFFFF',

  secondary: '#0D9488',
  secondaryHover: '#0F766E',
  secondarySoft: '#CCFBF1',
  // White on teal is 3.74:1 (fails), so a filled teal surface carries dark text.
  secondaryForeground: '#101522',
  secondaryStrong: '#0F766E',

  tertiary: '#D97706',
  tertiaryHover: '#B45309',
  tertiarySoft: '#FEF3C7',
  // White on amber is 3.19:1 (fails), so a filled amber surface carries dark text.
  tertiaryForeground: '#101522',
  tertiaryStrong: '#B45309',

  destructive: '#DC2626',
  destructiveForeground: '#FFFFFF',
  destructiveSoft: '#FEE2E2',
  // #DC2626 on #FEE2E2 is 3.95:1, so danger text on the soft background uses a darker red.
  destructiveStrong: '#B91C1C',
};

const dark: BaseColors = {
  background: '#101522',
  surface: '#192132',
  elevated: '#222D40',
  foreground: '#F1F5F9',
  mutedForeground: '#A3B1C2',
  border: '#344156',
  input: '#344156',

  primary: '#818CF8',
  primaryHover: '#A5B4FC',
  primarySoft: '#252B55',
  primaryForeground: '#101522',

  secondary: '#2DD4BF',
  secondaryHover: '#5EEAD4',
  secondarySoft: '#123C3A',
  secondaryForeground: '#101522',
  secondaryStrong: '#2DD4BF',

  tertiary: '#FBBF24',
  tertiaryHover: '#FCD34D',
  tertiarySoft: '#44351A',
  tertiaryForeground: '#101522',
  tertiaryStrong: '#FBBF24',

  destructive: '#F87171',
  destructiveForeground: '#101522',
  destructiveSoft: '#3B1D22',
  destructiveStrong: '#F87171',
};

/** ring = primary; chart series = primary, secondary, tertiary, primary-hover, muted (doc 09 §2, §5). */
function withDerived(base: BaseColors): ColorTokens {
  return {
    ...base,
    ring: base.primary,
    chart1: base.primary,
    chart2: base.secondary,
    chart3: base.tertiary,
    chart4: base.primaryHover,
    chart5: base.mutedForeground,
  };
}

export const colors: Readonly<Record<ThemeName, Readonly<ColorTokens>>> = {
  light: withDerived(light),
  dark: withDerived(dark),
};
