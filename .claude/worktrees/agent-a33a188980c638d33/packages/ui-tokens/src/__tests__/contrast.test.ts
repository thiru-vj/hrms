import { describe, expect, it } from 'vitest';
import { colors, type ColorToken, type ThemeName } from '../colors';
import { AA_TEXT, contrastRatio } from '../contrast';

const WHITE = '#FFFFFF';
const { light, dark } = colors;

interface Pair {
  name: string;
  text: string;
  bg: string;
  /** Ratio printed in doc 09 §4, used to cross-check the formula. */
  documented?: number;
}

/** Doc 09 §4 rows marked as passing (plus the dark-mode rule 3 and gaps the doc leaves open). */
const passingPairs: Pair[] = [
  {
    name: 'white on primary (light)',
    text: light.primaryForeground,
    bg: light.primary,
    documented: 6.29,
  },
  {
    name: 'dark bg on primary (dark)',
    text: dark.primaryForeground,
    bg: dark.primary,
    documented: 6.11,
  },
  {
    name: 'secondary-strong on white',
    text: light.secondaryStrong,
    bg: light.surface,
    documented: 5.47,
  },
  {
    name: 'tertiary-strong on white',
    text: light.tertiaryStrong,
    bg: light.surface,
    documented: 5.02,
  },
  {
    name: 'badge: secondary-strong on secondary-soft',
    text: light.secondaryStrong,
    bg: light.secondarySoft,
    documented: 4.86,
  },
  {
    name: 'badge: tertiary-strong on tertiary-soft',
    text: light.tertiaryStrong,
    bg: light.tertiarySoft,
    documented: 4.51,
  },
  {
    name: 'foreground on background (light)',
    text: light.foreground,
    bg: light.background,
    documented: 15.55,
  },
  {
    name: 'foreground on background (dark)',
    text: dark.foreground,
    bg: dark.background,
    documented: 16.63,
  },
  {
    name: 'muted on background (light)',
    text: light.mutedForeground,
    bg: light.background,
    documented: 4.55,
  },
  {
    name: 'muted on surface (dark)',
    text: dark.mutedForeground,
    bg: dark.surface,
    documented: 7.38,
  },
  {
    name: 'white on destructive (light)',
    text: light.destructiveForeground,
    bg: light.destructive,
    documented: 4.83,
  },
  // Rule 3: in dark mode every brand color passes as text on --surface.
  ...(['primary', 'secondary', 'tertiary', 'destructive'] as const).map((t) => ({
    name: `${t} as text on surface (dark)`,
    text: dark[t],
    bg: dark.surface,
  })),
];

/** Doc 09 §4 rows marked as failing for body text. */
const failingPairs: Pair[] = [
  { name: 'white on teal', text: WHITE, bg: light.secondary, documented: 3.74 },
  { name: 'white on amber', text: WHITE, bg: light.tertiary, documented: 3.19 },
  { name: 'teal as text on white', text: light.secondary, bg: WHITE, documented: 3.74 },
  { name: 'amber as text on white', text: light.tertiary, bg: WHITE, documented: 3.19 },
  {
    name: 'muted on elevated (light)',
    text: light.mutedForeground,
    bg: light.elevated,
    documented: 4.34,
  },
];

describe('documented passing pairs (doc 09 §4)', () => {
  it.each(passingPairs)('$name is ≥ 4.5:1', ({ text, bg, documented }) => {
    const ratio = contrastRatio(text, bg);
    expect(ratio).toBeGreaterThanOrEqual(AA_TEXT);
    if (documented !== undefined) {
      expect(ratio).toBeCloseTo(documented, 1);
    }
  });
});

describe('documented failing pairs (doc 09 §4)', () => {
  it.each(failingPairs)('$name really is < 4.5:1', ({ text, bg, documented }) => {
    const ratio = contrastRatio(text, bg);
    expect(ratio).toBeLessThan(AA_TEXT);
    if (documented !== undefined) {
      expect(ratio).toBeCloseTo(documented, 1);
    }
  });

  it('teal and amber never serve as text tokens: the -strong tokens are darker in light', () => {
    expect(light.secondaryStrong).not.toBe(light.secondary);
    expect(light.tertiaryStrong).not.toBe(light.tertiary);
  });

  it('filled teal and amber surfaces never carry white text', () => {
    for (const theme of [light, dark]) {
      expect(theme.secondaryForeground.toUpperCase()).not.toBe(WHITE);
      expect(theme.tertiaryForeground.toUpperCase()).not.toBe(WHITE);
    }
  });
});

/**
 * Every pair the component library actually renders as text. If a token changes and
 * breaks one of these, the build fails.
 */
describe.each<ThemeName>(['light', 'dark'])('text tokens used by components (%s)', (themeName) => {
  const t = colors[themeName];
  const pairs: [text: ColorToken, bg: ColorToken][] = [
    ['foreground', 'background'],
    ['foreground', 'surface'],
    ['foreground', 'elevated'],
    ['mutedForeground', 'background'],
    ['mutedForeground', 'surface'],
    ['primaryForeground', 'primary'],
    ['secondaryForeground', 'secondary'],
    ['tertiaryForeground', 'tertiary'],
    ['destructiveForeground', 'destructive'],
    ['primary', 'surface'],
    ['primary', 'background'],
    ['primary', 'primarySoft'],
    ['secondaryStrong', 'surface'],
    ['secondaryStrong', 'background'],
    ['secondaryStrong', 'secondarySoft'],
    ['tertiaryStrong', 'surface'],
    ['tertiaryStrong', 'background'],
    ['tertiaryStrong', 'tertiarySoft'],
    ['destructive', 'surface'],
    ['destructiveStrong', 'destructiveSoft'],
  ];

  it.each(pairs)('%s on %s is ≥ 4.5:1', (text, bg) => {
    expect(contrastRatio(t[text], t[bg])).toBeGreaterThanOrEqual(AA_TEXT);
  });
});
