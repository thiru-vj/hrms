'use client';

import { useSyncExternalStore } from 'react';
import { GallerySection, Specimen } from './GalleryLayout';

interface TokenFamily {
  name: string;
  tokens: readonly string[];
}

/** Every semantic color token from @hrms/ui-tokens (doc 09 §1–3, §5 charts). */
const COLOR_FAMILIES: readonly TokenFamily[] = [
  {
    name: 'Neutrals',
    tokens: [
      'background',
      'surface',
      'elevated',
      'foreground',
      'muted-foreground',
      'border',
      'input',
      'ring',
    ],
  },
  {
    name: 'Primary (indigo)',
    tokens: ['primary', 'primary-hover', 'primary-soft', 'primary-foreground'],
  },
  {
    name: 'Secondary (teal)',
    tokens: [
      'secondary',
      'secondary-hover',
      'secondary-soft',
      'secondary-strong',
      'secondary-foreground',
    ],
  },
  {
    name: 'Tertiary (amber)',
    tokens: [
      'tertiary',
      'tertiary-hover',
      'tertiary-soft',
      'tertiary-strong',
      'tertiary-foreground',
    ],
  },
  {
    name: 'Destructive',
    tokens: ['destructive', 'destructive-soft', 'destructive-strong', 'destructive-foreground'],
  },
  { name: 'Charts', tokens: ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5'] },
];

const ALL_COLOR_TOKENS = COLOR_FAMILIES.flatMap((family) => family.tokens);

/** Re-read on theme changes: next-themes swaps the class on <html>. */
function subscribeToThemeClass(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => {
    observer.disconnect();
  };
}

/** Resolved values of the color tokens in the current theme (none during SSR). */
function useResolvedTokens(): Readonly<Partial<Record<string, string>>> {
  const snapshot = useSyncExternalStore(
    subscribeToThemeClass,
    () => {
      const style = getComputedStyle(document.documentElement);
      return ALL_COLOR_TOKENS.map((token) => style.getPropertyValue(`--${token}`).trim()).join('|');
    },
    () => '',
  );
  const values = snapshot.split('|');
  const resolved: Partial<Record<string, string>> = {};
  ALL_COLOR_TOKENS.forEach((token, index) => {
    const value = values[index];
    if (value) resolved[token] = value;
  });
  return resolved;
}

const TYPE_SCALE = [
  { className: 'text-xs', size: '12px' },
  { className: 'text-sm', size: '13px' },
  { className: 'text-base', size: '14px (base)' },
  { className: 'text-md', size: '16px' },
  { className: 'text-lg', size: '18px' },
  { className: 'text-xl', size: '20px' },
  { className: 'text-2xl', size: '24px' },
  { className: 'text-3xl', size: '30px' },
  { className: 'text-4xl', size: '36px' },
] as const;

const WEIGHTS = [
  { className: 'font-normal', label: 'Regular 400' },
  { className: 'font-medium', label: 'Medium 500' },
  { className: 'font-semibold', label: 'Semibold 600' },
  { className: 'font-bold', label: 'Bold 700' },
] as const;

const RADII = ['rounded-sm', 'rounded-md', 'rounded-lg', 'rounded-xl', 'rounded-full'] as const;
const SHADOWS = ['shadow-sm', 'shadow-md', 'shadow-lg'] as const;

export function TokensSection() {
  const resolved = useResolvedTokens();

  return (
    <GallerySection
      id="tokens"
      title="Tokens"
      description="Semantic colors (values resolved for the current theme), type scale, radii and shadows. Switch the theme in the top bar to compare light and dark."
    >
      <Specimen title="Color tokens" components="bg-{token} · text-{token} · border-{token}" wide>
        <div className="space-y-5">
          {COLOR_FAMILIES.map((family) => (
            <div key={family.name} className="space-y-2">
              <h3 className="text-foreground text-sm font-medium">{family.name}</h3>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {family.tokens.map((token) => (
                  <li key={token} className="space-y-1.5">
                    <div
                      aria-hidden
                      className="border-border h-12 rounded-md border"
                      style={{ backgroundColor: `var(--${token})` }}
                    />
                    <p className="text-foreground font-mono text-xs">--{token}</p>
                    <p className="text-muted-foreground font-mono text-xs">
                      {resolved[token] ?? '…'}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Specimen>

      <Specimen title="Type scale" components="text-xs … text-4xl · font-sans">
        <ul className="space-y-2">
          {TYPE_SCALE.map(({ className, size }) => (
            <li key={className} className="flex items-baseline justify-between gap-4">
              <span className={`text-foreground truncate ${className}`}>Leave approved</span>
              <span className="text-muted-foreground shrink-0 font-mono text-xs">
                {className} · {size}
              </span>
            </li>
          ))}
        </ul>
      </Specimen>

      <Specimen title="Weights, mono and line height" components="font-* · font-mono · leading-*">
        <div className="space-y-4">
          <ul className="space-y-1">
            {WEIGHTS.map(({ className, label }) => (
              <li key={className} className={`text-foreground text-md ${className}`}>
                {label}
              </li>
            ))}
          </ul>
          <p className="text-foreground font-mono text-sm">EMP-00042 · LR-2026-0193</p>
          <p className="text-muted-foreground leading-body text-base">
            Body copy uses a 1.5 line height so longer descriptions, policy text and comments stay
            readable at the 14px base size.
          </p>
          <h3 className="text-foreground leading-heading text-2xl font-semibold">
            Headings use 1.2
          </h3>
        </div>
      </Specimen>

      <Specimen title="Radius and elevation" components="rounded-* · shadow-*" wide>
        <div className="flex flex-wrap gap-6">
          {RADII.map((radius) => (
            <div key={radius} className="space-y-1.5 text-center">
              <div className={`bg-primary-soft border-primary size-16 border ${radius}`} />
              <p className="text-muted-foreground font-mono text-xs">{radius}</p>
            </div>
          ))}
          {SHADOWS.map((shadow) => (
            <div key={shadow} className="space-y-1.5 text-center">
              <div className={`bg-surface border-border size-16 rounded-lg border ${shadow}`} />
              <p className="text-muted-foreground font-mono text-xs">{shadow}</p>
            </div>
          ))}
        </div>
      </Specimen>
    </GallerySection>
  );
}
