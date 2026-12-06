import { describe, expect, it } from 'vitest';
import { colors } from '../colors';
import { cssVar, renderTokensCss, toCssName } from '../css';

describe('renderTokensCss', () => {
  const css = renderTokensCss();

  it('emits a light :root block and a .dark block', () => {
    expect(css).toMatch(/^:root \{$/m);
    expect(css).toMatch(/^\.dark \{$/m);
  });

  it('emits every color token in both themes', () => {
    const [rootBlock = '', darkBlock = ''] = css.split('.dark {');
    for (const [token, value] of Object.entries(colors.light)) {
      expect(rootBlock).toContain(`--${toCssName(token)}: ${value.toLowerCase()};`);
    }
    for (const [token, value] of Object.entries(colors.dark)) {
      expect(darkBlock).toContain(`--${toCssName(token)}: ${value.toLowerCase()};`);
    }
  });

  it('uses kebab-case names', () => {
    expect(cssVar('mutedForeground')).toBe('--muted-foreground');
    expect(cssVar('chart3')).toBe('--chart-3');
    expect(css).toContain('--radius-lg: 12px;');
    expect(css).toContain('--z-toast: 90;');
  });

  it('disables motion under prefers-reduced-motion', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('--duration-sheet: 0ms;');
  });
});
