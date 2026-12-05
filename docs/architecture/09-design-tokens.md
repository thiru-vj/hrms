# 09 — Design Tokens

The source lives in `packages/ui-tokens/src/tokens.ts` (typed). A build step emits:

- `dist/tokens.css`: CSS variables under `:root` (light) and `.dark` (dark). It is consumed by the Tailwind v4 `@theme` mapping in `apps/web` / `packages/ui`.
- `dist/index.js`: a plain object for React Native (future).

Theme switching uses `next-themes` (`class` strategy; `light` / `dark` / `system`), persisted in `localStorage` with no flash of the wrong theme. Components reference **semantic** tokens only (`bg-surface`, `text-muted-foreground`, `bg-primary`). A lint rule blocks hex colors and Tailwind palette classes (`bg-indigo-600`) outside `ui-tokens`.

## 1. Brand families (exactly three)

| Token                  | Light   | Dark    | Use                                                     |
| ---------------------- | ------- | ------- | ------------------------------------------------------- |
| `--primary`            | #4F46E5 | #818CF8 | Primary actions, active nav, links, focus ring          |
| `--primary-hover`      | #4338CA | #A5B4FC | Hover / pressed                                         |
| `--primary-soft`       | #EEF2FF | #252B55 | Selected rows, subtle highlights                        |
| `--primary-foreground` | #FFFFFF | #101522 | Text on `--primary`                                     |
| `--secondary`          | #0D9488 | #2DD4BF | Success / present / approved, secondary accents, charts |
| `--secondary-hover`    | #0F766E | #5EEAD4 |                                                         |
| `--secondary-soft`     | #CCFBF1 | #123C3A | Success badge background                                |
| `--secondary-strong`   | #0F766E | #2DD4BF | **Text and icons** in the teal family                   |
| `--tertiary`           | #D97706 | #FBBF24 | Warning / pending / late, highlights, charts            |
| `--tertiary-hover`     | #B45309 | #FCD34D |                                                         |
| `--tertiary-soft`      | #FEF3C7 | #44351A | Pending badge background                                |
| `--tertiary-strong`    | #B45309 | #FBBF24 | **Text and icons** in the amber family                  |

## 2. Neutrals

| Token                                              | Light         | Dark          |
| -------------------------------------------------- | ------------- | ------------- |
| `--background`                                     | #F8FAFC       | #101522       |
| `--surface` (cards, popovers)                      | #FFFFFF       | #192132       |
| `--elevated` (table headers, hovered rows, inputs) | #F1F5F9       | #222D40       |
| `--foreground`                                     | #172033       | #F1F5F9       |
| `--muted-foreground`                               | #64748B       | #A3B1C2       |
| `--border` / `--input`                             | #E2E8F0       | #344156       |
| `--ring`                                           | = `--primary` | = `--primary` |

## 3. Functional state color (not a brand family)

Errors and destructive actions need an unambiguous signal, and none of the three brand hues can carry that meaning. One functional token is therefore added. It never appears as decoration.

| Token                      | Light   | Dark    |
| -------------------------- | ------- | ------- |
| `--destructive`            | #DC2626 | #F87171 |
| `--destructive-foreground` | #FFFFFF | #101522 |
| `--destructive-soft`       | #FEE2E2 | #3B1D22 |

Status mapping: approved/present → secondary; pending/late → tertiary; rejected/absent → destructive; cancelled/inactive → muted; info → primary.

## 4. Contrast verification (WCAG 2.x, computed)

| Pair                                         | Ratio         | Verdict                                                                                       |
| -------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------- |
| White on primary (light) #4F46E5             | 6.29          | AA ✓                                                                                          |
| Dark bg #101522 on primary (dark) #818CF8    | 6.11          | AA ✓ (white text on it would be 2.98 ✗, so dark uses a dark foreground)                       |
| White on teal #0D9488                        | 3.74          | **Fails** for body text; passes only for large text and UI parts                              |
| White on amber #D97706                       | 3.19          | **Fails** for body text                                                                       |
| Teal #0D9488 as text on white                | 3.74          | **Fails** → use `--secondary-strong` #0F766E (5.47 ✓)                                         |
| Amber #D97706 as text on white               | 3.19          | **Fails** → use `--tertiary-strong` #B45309 (5.02 ✓)                                          |
| Badge: #0F766E on #CCFBF1                    | 4.86          | AA ✓                                                                                          |
| Badge: #B45309 on #FEF3C7                    | 4.51          | AA ✓                                                                                          |
| Foreground on background (light / dark)      | 15.55 / 16.63 | AAA ✓                                                                                         |
| Muted on background (light)                  | 4.55          | AA ✓                                                                                          |
| Muted on elevated (light) #64748B on #F1F5F9 | 4.34          | Fails for small text → keep small muted text off `--elevated` in light, or use `--foreground` |
| Muted on surface (dark)                      | 7.38          | AA ✓                                                                                          |
| Destructive #DC2626 with white               | 4.83          | AA ✓                                                                                          |

**Resulting rules:**

1. Solid filled buttons with text use **primary** or **destructive** only.
2. Teal and amber appear as soft badges, icons, chart series, borders and accents. Text in those families uses the `-strong` tokens.
3. In dark mode every brand color passes as text on `--surface` (5.4–9.6).

## 5. Scale tokens

| Group           | Values                                                                                                                                                                        |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Font            | `Inter Variable` (UI), `JetBrains Mono` (codes / IDs). Sizes: 12 / 13 / 14 (base) / 16 / 18 / 20 / 24 / 30 / 36. Line height 1.5 body, 1.2 headings. Weights 400/500/600/700. |
| Spacing         | 4-px grid: 0, 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64                                                                                                                         |
| Radius          | `--radius-sm` 6px, `--radius-md` 8px (inputs, buttons), `--radius-lg` 12px (cards), `--radius-xl` 16px (dialogs), `--radius-full`                                             |
| Shadow (light)  | `sm: 0 1px 2px rgb(15 23 42 / .06)`, `md: 0 4px 12px rgb(15 23 42 / .08)`, `lg: 0 12px 32px rgb(15 23 42 / .12)`                                                              |
| Shadow (dark)   | Shadows are weaker; elevation is shown by the surface step (`background` → `surface` → `elevated`) plus a 1px `--border`                                                      |
| Control heights | `sm` 32px, `md` 36px (default), `lg` 40px; touch targets ≥ 40px on mobile breakpoints                                                                                         |
| Motion          | 150 ms (hover), 200 ms (popover), 250 ms (sheet); `ease-out`; all disabled under `prefers-reduced-motion`                                                                     |
| Charts          | `--chart-1` primary, `--chart-2` secondary, `--chart-3` tertiary, `--chart-4` primary-hover, `--chart-5` muted-foreground                                                     |
| Z-index         | dropdown 50, sticky 60, overlay 70, modal 80, toast 90                                                                                                                        |
