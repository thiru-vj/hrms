import { Inter, JetBrains_Mono } from 'next/font/google';

/** UI font, exposed as `--font-sans` (Tailwind's `font-sans` reads it). */
export const fontSans = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
});

/** Codes and IDs, exposed as `--font-mono` (Tailwind's `font-mono` reads it). */
export const fontMono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-mono',
});
