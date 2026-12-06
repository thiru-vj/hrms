'use client';

import { Button } from '@hrms/ui-web';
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
      action={<Button onClick={retry}>Try again</Button>}
    />
  );
}
