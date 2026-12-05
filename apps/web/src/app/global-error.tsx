'use client';

import { Button } from '@hrms/ui-web';
import { useEffect } from 'react';
import './globals.css';

interface GlobalErrorProps {
  error: unknown;
  retry: () => void;
}

/**
 * Replaces the root layout when it fails, so it renders its own <html>/<body> and cannot
 * rely on providers (next-themes is not mounted). It follows the OS color scheme.
 */
export default function GlobalError({ error, retry }: GlobalErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  useEffect(() => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.classList.toggle('dark', prefersDark);
  }, []);

  return (
    <html lang="en">
      <body className="bg-background text-foreground flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center font-sans">
        <title>Something went wrong · HRMS</title>
        <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
        <p className="text-muted-foreground max-w-md text-sm">
          The application failed to load. Try again, or reload the page.
        </p>
        <Button onClick={retry}>Try again</Button>
      </body>
    </html>
  );
}
