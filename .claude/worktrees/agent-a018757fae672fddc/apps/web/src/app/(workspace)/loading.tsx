import { LoaderCircle } from 'lucide-react';

/** Segment-level fallback while a workspace page streams in. */
export default function WorkspaceLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="text-muted-foreground flex min-h-[40dvh] items-center justify-center gap-2 text-sm"
    >
      <LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
      Loading…
    </div>
  );
}
