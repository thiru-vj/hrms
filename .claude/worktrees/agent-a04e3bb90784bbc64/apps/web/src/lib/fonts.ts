import { Inter, JetBrains_Mono } from 'next/font/google';

/**
 * UI font, exposed as `--font-inter`. globals.css puts it in front of the token stack in
 * `--font-sans` (which Tailwind's `font-sans` reads), so the token fallbacks still apply.
 */
export const fontSans = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

/** Codes and IDs, exposed as `--font-jetbrains-mono` (feeds `--font-mono` in globals.css). */
export const fontMono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jetbrains-mono',
});
