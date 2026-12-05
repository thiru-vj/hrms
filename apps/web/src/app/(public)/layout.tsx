import { Card, CardContent } from '@hrms/ui-web';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { routes } from '@/lib/routes';
import { BrandMark } from '@/shell/BrandMark';
import { ThemeToggle } from '@/shell/ThemeToggle';

/** Auth layout (doc 08 §1): centered card on the background with the brand mark and a theme toggle. */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-background flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-4 py-4 sm:px-6">
        <Link
          href={routes.login()}
          className="focus-visible:ring-ring focus-visible:ring-offset-background rounded-md focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          <BrandMark />
        </Link>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <Card className="w-full max-w-md py-8">
          <CardContent className="px-6 sm:px-8">{children}</CardContent>
        </Card>
      </main>
    </div>
  );
}
