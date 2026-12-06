import { webLibrary } from '@hrms/eslint-config/react';
import { defineConfig } from 'eslint/config';

/**
 * Colors come from semantic tokens only (doc 09): no Tailwind palette classes and
 * no raw hex values in component code. The token values live in @hrms/ui-tokens.
 */
const PALETTE =
  '/\\b(bg|text|border|ring|fill|stroke|from|to|via|outline|decoration|divide|placeholder|caret|accent|shadow)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\\b/';
const HEX = '/#[0-9a-fA-F]{3,8}\\b/';
const PALETTE_MSG =
  'Use semantic token classes (bg-surface, text-muted-foreground, bg-primary…), not Tailwind palette colors.';
const HEX_MSG = 'Raw hex colors are not allowed here. Add or use a token in @hrms/ui-tokens.';

export default defineConfig(webLibrary({ tsconfigRootDir: import.meta.dirname }), {
  name: 'hrms/ui-web/semantic-colors',
  files: ['src/**/*.{ts,tsx}'],
  rules: {
    'no-restricted-syntax': [
      'error',
      { selector: `Literal[value=${PALETTE}]`, message: PALETTE_MSG },
      { selector: `TemplateElement[value.raw=${PALETTE}]`, message: PALETTE_MSG },
      { selector: `JSXText[value=${PALETTE}]`, message: PALETTE_MSG },
      { selector: `Literal[value=${HEX}]`, message: HEX_MSG },
      { selector: `TemplateElement[value.raw=${HEX}]`, message: HEX_MSG },
    ],
  },
});
