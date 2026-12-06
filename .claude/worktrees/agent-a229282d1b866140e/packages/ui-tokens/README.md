# @hrms/ui-tokens

Design tokens: typed source of truth emitted as CSS variables and a JS object. Values follow [doc 09](../../docs/architecture/09-design-tokens.md).

- `src/*.ts`: the typed source (colors light/dark, typography, spacing, radius, shadows, motion, z-index).
- `pnpm generate` (turbo `generate`) writes `dist/tokens.css` (`:root` = light, `.dark` = dark). The file is committed so consumers need no build step; regenerate it after changing a token.
- Web: `@import '@hrms/ui-tokens/tokens.css'` (already included by `@hrms/ui-web/styles.css`).
- React Native / charts: `import { tokens } from '@hrms/ui-tokens'`.
- `src/__tests__/contrast.test.ts` fails the build if a documented text pair drops below WCAG AA (4.5:1).

Preset: `library`. See [docs/architecture/02-monorepo-structure.md](../../docs/architecture/02-monorepo-structure.md) for the dependency rules this package must follow.
