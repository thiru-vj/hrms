'use client';

import { TriangleExclamationPoint } from 'lucide-react';
import { useEffect } from 'react';
import { StatusScreen } from '@/shared/components/StatusScreen';

interface ErrorPageProps {
  error: unknown;
  retry: () => void;
}

const digestOf = (error: unknown): string | undefined =>
  error instanceof Error && 'digest' in error && typeof error.digest === 'string'
    ? error.digest
    : undefined;

/** Route-level error boundary (everything below the root layout). */
export default function ErrorPage({ error, retry }: ErrorPageProps) {
  useEffect(() => {
    // TODO(B28): report to the observability pipeline instead of the console.
    console.error(error);
  }, [error]);

  const digest = digestOf(error);

  return (
    <StatusScreen
      icon={TriangleExclamationPoint}
      title="Something went wrong"
      description={
        <>
          <p>An unexpected error occurred. You can try again.</p>
          {digest ? <p className="mt-2 font-mono text-xs">Reference: {digest}</p> : null}
        </>
      }
      action={
        <button
          type="button"
          onClick={retry}
          className="bg-primary text-primary-foreground focus-visible:ring-ring inline-flex h-9 items-center rounded-md px-4 text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          Try again
        </button>
      }
    />
  );
}
